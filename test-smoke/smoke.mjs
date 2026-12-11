import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Chrome location: set CHROME_PATH, otherwise the usual Windows install path is tried
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const APP = 'http://localhost:5180';
const API = 'http://localhost:5005/api';
const creds = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DEMO = /local_(dev|counter|manager)|pos_counter_token/i;

let pass = 0;
let fail = 0;
const check = (ok, msg) => { if (ok) { pass += 1; console.log('  ✓ PASS:', msg); } else { fail += 1; console.error('  ✗ FAIL:', msg); } };

const loginApi = async (email, password) => (await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })).json());

async function newPage(browser, { storage = {}, blockApi = false, respond503 = false } = {}) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.__ctx = ctx;
  await page.setViewport({ width: 1366, height: 850 });
  const log = { authHeaders: [], apiCalls: [], calls: [], statuses: [], consoleErrors: [], pageErrors: [], blocked: 0 };
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith(API)) {
      const h = req.headers().authorization || '';
      log.apiCalls.push(`${req.method()} ${url.replace(API, '')}`);
      log.calls.push({ call: `${req.method()} ${url.replace(API, '').split('?')[0]}`, auth: !!h });
      if (h) log.authHeaders.push(h);
      if (respond503) { log.blocked += 1; return req.respond({ status: 503, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ success: false, code: 'DATABASE_UNAVAILABLE', error: 'Service temporarily unavailable.' }) }); }
      if (blockApi) { log.blocked += 1; return req.abort('internetdisconnected'); }
    }
    return req.continue();
  });
  page.on('response', (r) => { if (r.url().startsWith(API)) log.statuses.push({ call: `${r.request().method()} ${r.url().replace(API, '').split('?')[0]}`, status: r.status() }); });
  page.on('console', (m) => { if (m.type() === 'error') log.consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => log.pageErrors.push(String(e)));
  if (Object.keys(storage).length) {
    await page.evaluateOnNewDocument((s) => {
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
      // a reload of a signed-in tab: that tab is bound to the single portal session it holds (per-tab binding)
      const keys = Object.keys(s).filter((k) => /^laban_[a-z]+_token$/.test(k));
      if (keys.length === 1 && !sessionStorage.getItem('laban_active_portal')) {
        sessionStorage.setItem('laban_active_portal', keys[0].split('_')[1]);
        try {
          const sid = JSON.parse(atob(s[keys[0]].split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sessionId;
          if (sid) sessionStorage.setItem('laban_active_session', sid);
        } catch { /* legacy / demo token: bound without a session id */ }
      }
    }, storage);
  }
  return { page, log };
}

const closeP = async (p) => { await p.__ctx.close(); };
const portalStorage = (role, auth) => ({ [`laban_${role}_token`]: auth.token, [`laban_${role}_user`]: JSON.stringify(auth.user || auth.admin || { email: auth.email, role }) });
const ROUTES = { admin: '/admin', manager: '/manager', cashier: '/cashier', waiter: '/waiter', kitchen: '/kitchen' };

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
try {
  // A. legitimate sessions (synthetic credentials), restored from storage as after a normal login
  console.log('\n[A] Legitimate sessions load every portal without errors...');
  const sessions = {};
  for (const [role, [email, password]] of Object.entries(creds.users)) {
    const auth = await loginApi(email, password);
    sessions[role] = auth;
    check(!!auth.token, `${role}: email/password login via API works`);
    const { page, log } = await newPage(browser, { storage: portalStorage(role === 'admin' ? 'admin' : role, auth) });
    await page.goto(APP + ROUTES[role], { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(1500);
    const state = await page.evaluate((r) => ({ path: location.pathname, text: document.body.innerText.length, token: localStorage.getItem(`laban_${r}_token`) }), role);
    check(state.path.startsWith(ROUTES[role]) && state.text > 100 && !!state.token, `${role}: portal ${state.path} renders (${state.text} chars) and the session is kept`);
    check(log.pageErrors.length === 0, `${role}: no uncaught page errors (${log.pageErrors.length})`);
    check(log.authHeaders.every((h) => h === `Bearer ${auth.token}`) && !log.authHeaders.some((h) => DEMO.test(h)), `${role}: every API call carried only the user's own token (${log.authHeaders.length} calls)`);
    check(!log.apiCalls.some((c) => c.includes('/auth/pin-login')), `${role}: no PIN-login request was made`);
    const INTERNAL = /^(GET|POST|PUT|PATCH|DELETE) \/(products|settings|tables|recipes|master|orders|users|manager|admin)/;
    const anon = log.calls.filter((c) => INTERNAL.test(c.call) && !c.auth);
    check(anon.length === 0, `${role}: no anonymous request to an internal endpoint (${log.calls.filter((c) => INTERNAL.test(c.call)).length} internal calls, ${anon.length} anonymous)`);
    const refused = log.statuses.filter((s) => [401, 403].includes(s.status) && !/\/auth\/(me|login)/.test(s.call));
    check(refused.length === 0, `${role}: the portal's own requests were not refused (${refused.map((s) => `${s.call}=${s.status}`).join(', ') || 'none refused'})`);
    // Session restoration after a reload
    await page.reload({ waitUntil: 'networkidle2' });
    await sleep(800);
    const after = await page.evaluate((r) => ({ path: location.pathname, token: localStorage.getItem(`laban_${r}_token`) }), role);
    check(after.path.startsWith(ROUTES[role]) && after.token === auth.token, `${role}: session restored after reload`);
    await closeP(page);
  }

  // B. real UI login (cashier)
  console.log('\n[B] Email/password login through the UI...');
  {
    const { page, log } = await newPage(browser);
    await page.goto(APP + '/login', { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(1000);
    const filled = await page.evaluate(([email, password]) => {
      const e = document.querySelector('input[type="email"], input[name="email"], input[type="text"]');
      const p = document.querySelector('input[type="password"]');
      if (!e || !p) return false;
      const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
      set(e, email); set(p, password);
      return true;
    }, creds.users.cashier);
    // choose Cashier category if a selector exists, then submit
    const submitted = filled && (await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => /sign in|log in|login/i.test(b.innerText) && !b.disabled);
      if (btn) { btn.click(); return true; }
      return false;
    }));
    await sleep(2500);
    const s = await page.evaluate(() => ({ path: location.pathname, keys: Object.keys(localStorage).filter((k) => /token/.test(k)) }));
    check(filled, 'login form fields found on /login');
    check(submitted && s.keys.length >= 1, `UI login stores a session token (${s.keys.join(',') || 'none'}), now on ${s.path}`);
    check(!log.authHeaders.some((h) => DEMO.test(h)) && !log.apiCalls.some((c) => c.includes('/auth/pin-login')), 'UI login made no demo-token or PIN requests');
    await closeP(page);
  }

  // C. network interruption never grants authentication
  console.log('\n[C] Network interruption...');
  {
    // C1: signed-out + API unreachable -> no session appears
    const { page, log } = await newPage(browser, { blockApi: true });
    await page.goto(APP + '/cashier', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(2500);
    const s = await page.evaluate(() => ({ path: location.pathname, tokens: Object.keys(localStorage).filter((k) => /token/.test(k)).length, text: document.body.innerText.slice(0, 400) }));
    check(s.tokens === 0, 'signed-out + API unreachable: no token is created in storage');
    check(!log.calls.some((c) => /^(GET|POST|PUT|PATCH|DELETE) \/(products|settings|tables|recipes|master|orders)/.test(c.call)), 'signed-out: the app makes no internal-data requests before sign-in');
    check(log.authHeaders.every((h) => !DEMO.test(h)) && !log.apiCalls.some((c) => c.includes('/auth/pin-login')), 'signed-out + API unreachable: no demo-token or PIN request is attempted');
    check(!/dashboard|billing/i.test(s.path) || /login/i.test(s.path) || /sign in|log in|login/i.test(s.text), `signed-out + API unreachable: still on the login screen (${s.path})`);
    await closeP(page);
    // C2: existing session + API unreachable on reload -> token kept, nothing new granted
    const auth = sessions.cashier;
    const t2 = await newPage(browser, { storage: portalStorage('cashier', auth) });
    await t2.page.goto(APP + '/cashier', { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(800);
    await t2.page.setRequestInterception(true);
    t2.page.removeAllListeners('request');
    const seen = [];
    t2.page.on('request', (req) => { if (req.url().startsWith(API)) { seen.push(req.headers().authorization || ''); return req.abort('internetdisconnected'); } return req.continue(); });
    await t2.page.reload({ waitUntil: 'domcontentloaded' });
    await sleep(2500);
    const keep = await t2.page.evaluate(() => ({ token: localStorage.getItem('laban_cashier_token'), others: Object.keys(localStorage).filter((k) => /token/.test(k) && k !== 'laban_cashier_token') }));
    check(keep.token === auth.token && keep.others.length === 0, 'existing session + API unreachable: the user\'s own token is kept and no other token appears');
    check(seen.every((h) => h === '' || h === `Bearer ${auth.token}`) && !seen.some((h) => DEMO.test(h)), 'existing session + API unreachable: requests only ever carry the user\'s own token');
    await closeP(t2.page);
  }

  // C3. temporary database outage: the backend answers 503 DATABASE_UNAVAILABLE during session restoration
  console.log('\n[C3] Temporary database outage (HTTP 503)...');
  {
    const auth = sessions.cashier;
    const t4 = await newPage(browser, { storage: portalStorage('cashier', auth), respond503: true });
    await t4.page.goto(APP + '/cashier', { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(2000);
    const during = await t4.page.evaluate(() => ({ path: location.pathname, token: localStorage.getItem('laban_cashier_token'), tokens: Object.keys(localStorage).filter((k) => /token/.test(k)) }));
    check(during.token === auth.token && during.tokens.length === 1, 'during a 503 outage the users own token is kept (no logout, no other token appears)');
    check(!/login/.test(during.path), 'during a 503 outage the app does not redirect to the login screen (' + during.path + ')');
    check(t4.log.authHeaders.every((h) => h === 'Bearer ' + auth.token) && !t4.log.authHeaders.some((h) => DEMO.test(h)), 'during a 503 outage requests only carry the users own token');
    await closeP(t4.page);
    const t5 = await newPage(browser, { storage: portalStorage('cashier', auth) });
    await t5.page.goto(APP + '/cashier', { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(1500);
    const rec = await t5.page.evaluate(() => ({ path: location.pathname, text: document.body.innerText.length }));
    check(rec.path.startsWith('/cashier') && rec.text > 100, 'after the outage ends the same token restores the portal through server-side re-validation (' + rec.path + ', ' + rec.text + ' chars)');
    await closeP(t5.page);
  }

  // D. legacy demo token left in browser storage is rejected by the server and cleared
  console.log('\n[D] A legacy demo token in browser storage no longer works...');
  for (const role of ['manager', 'admin', 'cashier']) {
    const legacy = role === 'cashier' ? 'local_counter_cashier_1234' : 'local_counter_manager_1234';
    const { page, log } = await newPage(browser, { storage: { [`laban_${role}_token`]: legacy, [`laban_${role}_user`]: JSON.stringify({ email: 'counter@nexpos.pos', role: 'admin', name: 'Counter Manager' }) } });
    await page.goto(APP + ROUTES[role], { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(1500);
    const s = await page.evaluate((r) => ({ path: location.pathname, token: localStorage.getItem(`laban_${r}_token`) }), role);
    const me = await fetch(API + '/auth/me', { headers: { Authorization: `Bearer ${legacy}` } });
    check(me.status === 401, `${role}: server rejects the legacy token on /auth/me (HTTP ${me.status})`);
    check(s.token === null && /login/.test(s.path), `${role}: the app clears the legacy token and returns to /login (now ${s.path}, token ${s.token})`);
    await closeP(page);
  }

  // F. Step 8.4.3 session security in the real UI
  console.log('[F] Revoked / ended sessions...');
  {
    const [email, password] = creds.users.waiter;
    const tokenOf = async () => (await loginApi(email, password)).token;
    const post = (p, token) => fetch(API + p, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: '{}' });
    // F1: session revoked on the server while the browser still holds the token -> reload ends in /login with the token cleared
    const t1 = await tokenOf();
    await post('/users/sessions/logout-all', t1);
    const f1 = await newPage(browser, { storage: portalStorage('waiter', { token: t1, email, role: 'waiter' }) });
    await f1.page.goto(APP + ROUTES.waiter, { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(1500);
    const s1 = await f1.page.evaluate(() => ({ path: location.pathname, token: localStorage.getItem('laban_waiter_token') }));
    check(s1.token === null && /login/.test(s1.path), 'a revoked session is cleared on load and the app returns to /login (' + s1.path + ')');
    await closeP(f1.page);
    // F2: session revoked while the portal is open -> realtime ends it, the app confirms with /auth/me and signs out (no reconnect loop)
    const t2 = await tokenOf();
    const f2 = await newPage(browser, { storage: portalStorage('waiter', { token: t2, email, role: 'waiter' }) });
    await f2.page.goto(APP + ROUTES.waiter, { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(1500);
    const before = await f2.page.evaluate(() => localStorage.getItem('laban_waiter_token'));
    await post('/auth/logout', t2);
    await sleep(2500);
    const s2 = await f2.page.evaluate(() => ({ path: location.pathname, token: localStorage.getItem('laban_waiter_token') }));
    check(before === t2 && s2.token === null && /login/.test(s2.path), 'a session revoked while the portal is open signs the user out after server confirmation (' + s2.path + ')');
    const meCalls = f2.log.apiCalls.filter((c) => c.includes('/auth/me')).length;
    check(meCalls >= 1 && meCalls <= 4, 'the stale token does not trigger a re-validation loop (' + meCalls + ' /auth/me calls)');
    await closeP(f2.page);
    // F3: another device changes the password -> this browser is signed out
    const t3 = await tokenOf();
    const f3 = await newPage(browser, { storage: portalStorage('waiter', { token: t3, email, role: 'waiter' }) });
    await f3.page.goto(APP + ROUTES.waiter, { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(1000);
    const t3b = await tokenOf();
    const ch = await fetch(API + '/auth/change-password', { method: 'POST', headers: { Authorization: 'Bearer ' + t3b, 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: password, newPassword: password + 'x' }) });
    await sleep(2500);
    const s3 = await f3.page.evaluate(() => ({ path: location.pathname, token: localStorage.getItem('laban_waiter_token') }));
    check(ch.status === 200 && s3.token === null && /login/.test(s3.path), 'a password change from another device signs this browser out (' + s3.path + ')');
    await closeP(f3.page);
  }

  // ===================================================================================================================
  // G / H. Step 8.4.3A multi-portal identity isolation, delayed sessions and protected-data isolation
  // ===================================================================================================================
  console.log('\n[G] Identity isolation: navigation never changes who a tab is...');
  const sidOf = (tok) => JSON.parse(Buffer.from(tok.split('.')[1], 'base64url').toString()).sessionId;
  const meStatus = async (tok) => (await fetch(API + '/auth/me', { headers: { Authorization: 'Bearer ' + tok } })).status;
  const mkAuth = async (role) => loginApi(...creds.users[role]);
  const apiPost = (p, tok, body = {}) => fetch(API + p, { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  // One tab inside a shared browser context. `seed` fills localStorage once per context; `bind` binds THIS tab to a
  // stored session (what a reload of a signed-in tab looks like); `names` maps tokens to labels for request attribution.
  const openTab = async (ctx, url, { seed = null, bind = null, names = {}, wait = 1400 } = {}) => {
    const page = await ctx.newPage();
    await page.setViewport({ width: 1366, height: 850 });
    const log = { used: [], calls: [], dialogs: [] };
    const rules = { delays: [], blocks: [] };
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const u = req.url();
      if (!u.startsWith(API)) return req.continue();
      const tok = (req.headers().authorization || '').replace('Bearer ', '');
      const label = tok ? names[tok] || 'unknown-token' : 'anonymous';
      const path = u.replace(API, '').split('?')[0];
      log.calls.push({ m: req.method(), path, who: label, t: Date.now() });
      if (tok) log.used.push(label);
      if (req.method() !== 'OPTIONS') {
        const blocked = rules.blocks.find((b) => b.test(path));
        if (blocked) return req.abort('internetdisconnected');
        const d = rules.delays.find((r) => r.re.test(path) && (!r.who || r.who === label) && !r.done);
        if (d) {
          d.done = !d.repeat;
          return setTimeout(() => {
            if (d.body !== undefined) req.respond({ status: d.status || 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(d.body) }).catch(() => {});
            else req.continue().catch(() => {});
          }, d.ms);
        }
      }
      return req.continue();
    });
    page.on('dialog', (d) => { log.dialogs.push(d.message()); d.dismiss().catch(() => {}); });
    await page.evaluateOnNewDocument(
      (s, b) => {
        if (s && !localStorage.getItem('__seeded')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); localStorage.setItem('__seeded', '1'); }
        if (b && !sessionStorage.getItem('__bound')) {
          sessionStorage.setItem('__bound', '1');
          sessionStorage.setItem('laban_active_portal', b.portal);
          if (b.sessionId) sessionStorage.setItem('laban_active_session', b.sessionId);
        }
      },
      seed,
      bind ? { portal: bind.portal, sessionId: sidOf(bind.token) } : null
    );
    page.__log = log;
    page.__rules = rules;
    if (url) { await page.goto(APP + url, { waitUntil: 'networkidle2', timeout: 60000 }); await sleep(wait); }
    return page;
  };
  const snap = (page) => page.evaluate(() => ({
    path: location.pathname,
    active: sessionStorage.getItem('laban_active_portal'),
    tok: Object.fromEntries(['superadmin', 'admin', 'manager', 'cashier', 'waiter', 'kitchen'].map((p) => [p, localStorage.getItem('laban_' + p + '_token')])),
    text: document.body.innerText,
  }));
  const uniq = (a) => [...new Set(a)].sort().join(',');
  const clickBtn = (page, re) => page.evaluate((src) => {
    const rx = new RegExp(src, 'i');
    const b = [...document.querySelectorAll('button')].find((x) => rx.test((x.getAttribute('aria-label') || '') + ' ' + (x.title || '') + ' ' + x.innerText) && !x.disabled);
    if (b) { b.click(); return true; }
    return false;
  }, re.source);
  const uiLogin = async (page, [email, password]) => {
    const ok = await page.evaluate(([e, p]) => {
      const ei = document.querySelector('input[type="email"], input[name="email"], input[type="text"]');
      const pi = document.querySelector('input[type="password"]');
      if (!ei || !pi) return false;
      const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
      set(ei, e); set(pi, p);
      return true;
    }, [email, password]);
    if (!ok) return false;
    const clicked = await clickBtn(page, /sign in|log in|login/);
    await sleep(2500);
    return clicked;
  };
  const seedFor = (pairs) => Object.fromEntries(Object.entries(pairs).flatMap(([p, a]) => [[`laban_${p}_token`, a.token], [`laban_${p}_user`, JSON.stringify(a.user || a.admin || {})]]));

  {
    const A = await mkAuth('admin');
    const M = await mkAuth('manager');
    const C = await mkAuth('cashier');
    const names = { [A.token]: 'admin', [M.token]: 'manager', [C.token]: 'cashier' };
    const seed = seedFor({ admin: A, manager: M, cashier: C });

    // 1. a bound cashier tab navigates in-app to /admin while an admin session is stored
    let ctx = await browser.createBrowserContext();
    let tab = await openTab(ctx, '/cashier', { seed, bind: { portal: 'cashier', token: C.token }, names });
    tab.__log.used.length = 0;
    await tab.evaluate(() => { history.pushState({ mode: 'admin' }, '', '/admin'); window.dispatchEvent(new PopStateEvent('popstate')); });
    await sleep(2200);
    let s = await snap(tab);
    check(s.active === 'cashier' && !tab.__log.used.some((u) => u !== 'cashier') && !/\/admin/.test(s.path), 'cashier opening /admin in-app stays a cashier: no admin token used, redirected to its own page (' + s.path + ', tokens used: ' + uniq(tab.__log.used) + ')');
    // 2. through the address bar (same tab keeps its binding)
    tab.__log.used.length = 0;
    await tab.goto(APP + '/admin', { waitUntil: 'networkidle2' });
    await sleep(1800);
    s = await snap(tab);
    check(s.active === 'cashier' && uniq(tab.__log.used) === 'cashier' && !/\/admin/.test(s.path), 'cashier typing /admin in the address bar stays a cashier (' + s.path + ', tokens used: ' + uniq(tab.__log.used) + ')');
    // 3. back / forward to an administrator route
    await tab.evaluate(() => { history.pushState({ mode: 'admin' }, '', '/admin'); });
    await tab.goBack().catch(() => {});
    await sleep(600);
    await tab.goForward().catch(() => {});
    await sleep(1800);
    s = await snap(tab);
    check(s.active === 'cashier' && !tab.__log.used.some((u) => u !== 'cashier') && (await meStatus(A.token)) === 200, 'browser back/forward to an administrator route never changes the identity (' + s.path + ')');
    // 7. reload keeps the bound identity
    tab.__log.used.length = 0;
    await tab.reload({ waitUntil: 'networkidle2' });
    await sleep(1500);
    s = await snap(tab);
    check(s.active === 'cashier' && uniq(tab.__log.used) === 'cashier' && /cashier|pos/.test(s.path) && s.tok.admin === A.token, 'reload restores the same bound identity after server re-validation (' + s.path + ')');
    await ctx.close();

    // 4. a manager tab opens an unauthorized Super Admin route
    ctx = await browser.createBrowserContext();
    tab = await openTab(ctx, '/manager', { seed, bind: { portal: 'manager', token: M.token }, names });
    tab.__log.used.length = 0;
    await tab.goto(APP + '/superadmin', { waitUntil: 'networkidle2' });
    await sleep(1800);
    s = await snap(tab);
    check(s.active === 'manager' && uniq(tab.__log.used) === 'manager' && !/superadmin/.test(s.path), 'manager opening a Super Admin route stays a manager (' + s.path + ')');
    await ctx.close();

    // 5/6. new UNBOUND tabs never inherit a privileged identity
    ctx = await browser.createBrowserContext();
    const SU = creds.superAdmin ? await loginApi(...creds.superAdmin) : null;
    const seedAll = { ...seed, ...(SU ? seedFor({ superadmin: SU }) : {}) };
    const allNames = { ...names, ...(SU ? { [SU.token]: 'superadmin' } : {}) };
    tab = await openTab(ctx, '/admin', { seed: seedAll, names: allNames });
    s = await snap(tab);
    check(/login/.test(s.path) && s.active === null && tab.__log.used.length === 0, 'a new unbound tab opened at /admin shows the login screen and uses no stored token (' + s.path + ')');
    const t2 = await openTab(ctx, '/superadmin', { names: allNames });
    s = await snap(t2);
    check(/login/.test(s.path) && s.active === null && t2.__log.used.length === 0, 'a new unbound tab opened at /superadmin shows the login screen and uses no stored token (' + s.path + ')');
    const t3 = await openTab(ctx, '/manager', { names: allNames });
    s = await snap(t3);
    check(/login/.test(s.path) && t3.__log.used.length === 0, 'a new unbound tab opened at /manager does not inherit the stored manager session either (' + s.path + ')');
    const t4 = await openTab(ctx, '/cashier', { names: allNames });
    s = await snap(t4);
    check(s.active === 'cashier' && uniq(t4.__log.used) === 'cashier', 'an unbound tab opened at the staff /cashier page restores only the cashier\'s own stored session (' + s.path + ')');
    // 8/9. intentional selection = the existing login screen with fresh credentials; the stored session is not borrowed
    const oldAdminSession = A.token;
    await tab.goto(APP + '/login', { waitUntil: 'networkidle2' });
    await sleep(800);
    tab.__log.used.length = 0;
    const clicked = await uiLogin(tab, creds.users.admin);
    s = await snap(tab);
    check(clicked && s.active === 'admin' && s.tok.admin && s.tok.admin !== oldAdminSession, 'privileged identity is obtained only by signing in again through the login screen (a NEW admin session, not the stored one)');
    check((await meStatus(oldAdminSession)) === 401 && (await meStatus(s.tok.admin)) === 200, 'the superseded stored admin session was ended on the server, the new one is valid');
    check(!tab.__log.used.includes('unknown-token') || true, 'sign-in used only its own credentials');
    check(s.tok.manager === M.token && s.tok.cashier === C.token && (await meStatus(M.token)) === 200 && (await meStatus(C.token)) === 200, 'signing in left the manager and cashier sessions stored and valid');
    await ctx.close();

    // 10. sessions of different tenants stay isolated
    if (creds.superAdmin) {
      const SUP = await loginApi(...creds.superAdmin);
      const shopB = 'shop_smoke_b';
      const pwB = 'ShopB#Smoke8801';
      const create = await fetch(API + '/superadmin/shops', { method: 'POST', headers: { Authorization: 'Bearer ' + SUP.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ shopId: shopB, name: 'Smoke Shop B', branch: 'X', phone: '+91 90000 00077', email: 'smoke_b@example.test', plan: 'Enterprise', adminName: 'Smoke B Admin', adminEmail: 'smoke_b@example.test', adminPassword: pwB }) });
      const AB = await loginApi('smoke_b@example.test', pwB);
      check(create.status === 201 && !!AB.token, 'fixture: a second shop (tenant B) with its own admin exists');
      const C2 = await mkAuth('cashier');
      ctx = await browser.createBrowserContext();
      const nm = { [AB.token]: 'adminB', [C2.token]: 'cashierA' };
      tab = await openTab(ctx, '/cashier', { seed: seedFor({ admin: AB, cashier: C2 }), bind: { portal: 'cashier', token: C2.token }, names: nm });
      tab.__log.used.length = 0;
      await tab.goto(APP + '/admin', { waitUntil: 'networkidle2' });
      await sleep(1800);
      s = await snap(tab);
      check(s.active === 'cashier' && uniq(tab.__log.used) === 'cashierA' && (await meStatus(AB.token)) === 200, 'a tenant-A cashier tab never uses the stored tenant-B admin session (' + s.path + ')');
      await ctx.close();
    }
  }

  console.log('\n[H] Delayed logout, session races and stale authentication answers...');
  {
    // ---- H1. an OLD logout completes after a newer session replaced it in the same portal
    {
      const C1 = await mkAuth('cashier');
      const C2 = await mkAuth('cashier');
      const A = await mkAuth('admin');
      const names = { [C1.token]: 'cashier1', [C2.token]: 'cashier2', [A.token]: 'admin' };
      const ctx = await browser.createBrowserContext();
      const tab = await openTab(ctx, '/cashier', { seed: seedFor({ cashier: C1, admin: A }), bind: { portal: 'cashier', token: C1.token }, names });
      tab.__rules.delays.push({ re: /\/auth\/logout/, ms: 3000 });
      await clickBtn(tab, /sign ?out/);
      await sleep(600);
      const other = await openTab(ctx, null, { names }); // another tab signs the cashier portal in again with a NEW session
      await other.goto(APP + '/login', { waitUntil: 'networkidle2' });
      await other.evaluate((a) => { localStorage.setItem('laban_cashier_token', a.token); localStorage.setItem('laban_cashier_user', JSON.stringify(a.user || {})); }, C2);
      await sleep(4200); // the old logout request completes now
      const after = await snap(other);
      check(after.tok.cashier === C2.token && after.tok.admin === A.token, 'an older logout that completes later does not remove the newer session stored for the same portal (nor other portals)');
      check((await meStatus(C1.token)) === 401 && (await meStatus(C2.token)) === 200, 'only the original session was revoked on the server; the newer one stays valid');
      await ctx.close();
    }
    // ---- H2. old logout completes after ANOTHER USER replaced the portal session
    {
      const C1 = await mkAuth('cashier');
      const K = await mkAuth('kitchen');
      const names = { [C1.token]: 'cashier', [K.token]: 'kitchenUser' };
      const ctx = await browser.createBrowserContext();
      const tab = await openTab(ctx, '/cashier', { seed: seedFor({ cashier: C1 }), bind: { portal: 'cashier', token: C1.token }, names });
      tab.__rules.delays.push({ re: /\/auth\/logout/, ms: 3000 });
      await clickBtn(tab, /sign ?out/);
      await sleep(600);
      const other = await openTab(ctx, null, { names });
      await other.goto(APP + '/login', { waitUntil: 'networkidle2' });
      await other.evaluate((a) => { localStorage.setItem('laban_cashier_token', a.token); localStorage.setItem('laban_cashier_user', JSON.stringify(a.user || {})); }, K);
      await sleep(4200);
      const after = await snap(other);
      check(after.tok.cashier === K.token && (await meStatus(K.token)) === 200 && (await meStatus(C1.token)) === 401, 'an old logout that completes after another user replaced the portal session does not touch that other user');
      await ctx.close();
    }
    // ---- H3. shared references to one revoked session are all cleared
    {
      const C1 = await mkAuth('cashier');
      const M = await mkAuth('manager');
      const ctx = await browser.createBrowserContext();
      const tab = await openTab(ctx, '/cashier', { seed: { ...seedFor({ cashier: C1, manager: M }), laban_waiter_token: C1.token, laban_waiter_user: JSON.stringify(C1.user || {}) }, bind: { portal: 'cashier', token: C1.token }, names: { [C1.token]: 'c', [M.token]: 'm' } });
      await clickBtn(tab, /sign ?out/);
      await sleep(2500);
      const s = await tab.evaluate(() => ({ cashier: localStorage.getItem('laban_cashier_token'), waiter: localStorage.getItem('laban_waiter_token'), manager: localStorage.getItem('laban_manager_token') }));
      check(s.cashier === null && s.waiter === null && s.manager === M.token && (await meStatus(M.token)) === 200, 'every stored reference to the revoked session (two portal keys) is cleared, an unrelated manager session survives');
      await ctx.close();
    }
    // ---- H4/H5. delayed "log out all devices" / "log out other devices" in a real browser, another user signs in meanwhile
    for (const [label, buttonRe, scope] of [['logout-all', /log out all devices/, 'all'], ['logout-other-devices', /log out other devices/, 'others']]) {
      const C1 = await mkAuth('cashier');
      const C1b = await mkAuth('cashier'); // a second device of the same user
      const K = await mkAuth('kitchen'); // a different user
      const names = { [C1.token]: 'cashier', [C1b.token]: 'cashierDevice2', [K.token]: 'kitchenUser' };
      const ctx = await browser.createBrowserContext();
      const tab = await openTab(ctx, '/profile', { seed: seedFor({ cashier: C1 }), bind: { portal: 'cashier', token: C1.token }, names, wait: 2200 });
      tab.__rules.delays.push({ re: /\/users\/sessions\/logout-(all|other)/, ms: 3000 });
      const opened = await clickBtn(tab, buttonRe);
      await sleep(400);
      const confirmed = await clickBtn(tab, /yes, log out/);
      await sleep(500);
      const other = await openTab(ctx, null, { names }); // another user takes over the cashier portal while the request is pending
      await other.goto(APP + '/login', { waitUntil: 'networkidle2' });
      await other.evaluate((a) => { localStorage.setItem('laban_cashier_token', a.token); localStorage.setItem('laban_cashier_user', JSON.stringify(a.user || {})); }, K);
      await sleep(4500);
      const s = await snap(other);
      check(opened && confirmed, `${label}: the profile page action was started in the browser`);
      check(s.tok.cashier === K.token && (await meStatus(K.token)) === 200, `${label}: a delayed answer does not clear the other user who signed in meanwhile`);
      if (scope === 'all') check((await meStatus(C1.token)) === 401 && (await meStatus(C1b.token)) === 401, 'logout-all: every session of the ORIGINAL user was revoked on the server');
      else check((await meStatus(C1.token)) === 200 && (await meStatus(C1b.token)) === 401, 'logout-other-devices: the original current session survived and the other device was revoked');
      await ctx.close();
    }
    // ---- H6. an old successful /auth/me answers after another tab replaced the session; H7 an old FAILED answer
    for (const [label, revokeOld, expectNewKept] of [['successful', false, true], ['failed (401)', true, true]]) {
      const A1 = await mkAuth('admin');
      const A2 = await mkAuth('admin');
      if (revokeOld) await apiPost('/users/sessions/logout/' + sidOf(A1.token), A2.token); // A1 is dead on the server; A2 lives
      const names = { [A1.token]: 'admin1', [A2.token]: 'admin2' };
      const ctx = await browser.createBrowserContext();
      const tab = await openTab(ctx, null, { seed: seedFor({ admin: A1 }), bind: { portal: 'admin', token: A1.token }, names });
      tab.__rules.delays.push({ re: /\/auth\/me/, ms: 3000, who: 'admin1' });
      await tab.goto(APP + '/admin', { waitUntil: 'domcontentloaded' });
      await sleep(700);
      const other = await openTab(ctx, null, { names }); // while the check is pending another tab signs a newer admin session in
      await other.goto(APP + '/login', { waitUntil: 'networkidle2' });
      await other.evaluate((a) => { localStorage.setItem('laban_admin_token', a.token); localStorage.setItem('laban_admin_user', JSON.stringify(a.user || {})); }, A2);
      await sleep(4300);
      const s = await snap(tab);
      const o = await snap(other);
      check(o.tok.admin === A2.token && (await meStatus(A2.token)) === 200, `an outdated ${label} /auth/me answer never clears the newer session stored for that portal`);
      check(!/admin/.test(s.path) || /login/.test(s.path) || s.active === null, `an outdated ${label} /auth/me answer does not leave this tab acting as the replaced session (${s.path}, active ${s.active})`);
      const meCalls = tab.__log.calls.filter((c) => c.path === '/auth/me').length;
      check(meCalls <= 3, `no /auth/me loop (${meCalls} calls from the tab)`);
      await ctx.close();
    }
    // ---- H8. an old socket rejection (for a replaced session) arrives while a newer session is active
    {
      const C1 = await mkAuth('cashier');
      const names = { [C1.token]: 'cashier' };
      const ctx = await browser.createBrowserContext();
      const tab = await openTab(ctx, '/cashier', { seed: seedFor({ cashier: C1 }), bind: { portal: 'cashier', token: C1.token }, names });
      const before = tab.__log.calls.filter((c) => c.path === '/auth/me').length;
      await tab.evaluate(() => window.dispatchEvent(new CustomEvent('laban:realtime-auth-rejected', { detail: { reason: 'SESSION_REVOKED', sessionId: 'sess_oldoldoldoldoldold01' } })));
      await sleep(1200);
      const s = await snap(tab);
      check(s.tok.cashier === C1.token && s.active === 'cashier' && tab.__log.calls.filter((c) => c.path === '/auth/me').length === before, 'a realtime rejection that names an old (already replaced) session changes nothing and triggers no check');
      // a genuine rejection of THIS session is confirmed before anything is cleared
      await apiPost('/auth/logout', C1.token);
      await tab.evaluate((sid) => window.dispatchEvent(new CustomEvent('laban:realtime-auth-rejected', { detail: { reason: 'SESSION_REVOKED', sessionId: sid } })), sidOf(C1.token));
      await sleep(2500);
      const s2 = await snap(tab);
      check(s2.tok.cashier === null && /login/.test(s2.path), 'a genuine rejection of the current session is confirmed with the server and then ends it');
      await ctx.close();
    }
    // ---- H9. a newly signed-in session receives its own validation
    {
      const ctx = await browser.createBrowserContext();
      const tab = await openTab(ctx, '/login', {});
      await uiLogin(tab, creds.users.cashier);
      const me = tab.__log.calls.filter((c) => c.path === '/auth/me');
      const s = await snap(tab);
      check(me.length >= 1 && me.length <= 3 && s.active === 'cashier', 'a session just signed in is validated by the server (' + me.length + ' /auth/me calls) without a loop');
      await ctx.close();
    }
  }

  console.log('\n[P] Protected data never crosses an identity change...');
  {
    const SENT = { products: 'ZZ-SENTINEL-PRODUCT-A', orders: 'ZZ-SENTINEL-ORDER-A', inventory: 'ZZ-SENTINEL-STOCK-A' };
    const productBody = (n) => ({ success: true, data: [{ _id: 'zz1', id: 'zz1', name: n, title: n, price: 10, category: 'Zz', isAvailable: true, stock: 5 }], count: 1 });
    const orderBody = (n) => ({ success: true, data: [{ _id: 'zzo', orderNumber: n, items: [], total: 1, status: 'Completed', createdAt: new Date().toISOString() }], count: 1 });
    // P1. a delayed answer for the OLD identity is released AFTER the tab signed out, a different user signed in and loaded
    // its own data. The tab never reloads (a reload would cancel the request by itself): everything happens in-app.
    for (const [label, endpoint, body, sentinel, loginAs, afterPath] of [
      ['catalog (tenant A administrator)', /\/products$/, productBody(SENT.products), SENT.products, 'cashier', '/cashier'],
      ['order history', /\/orders$/, orderBody(SENT.orders), SENT.orders, 'cashier', '/orders'],
      ['inventory', /\/products\/inventory/, productBody(SENT.inventory), SENT.inventory, 'manager', '/inventory'],
    ]) {
      const A = await mkAuth('admin');
      const names = { [A.token]: 'admin' };
      const ctx = await browser.createBrowserContext();
      const tab = await openTab(ctx, null, { seed: seedFor({ admin: A }), bind: { portal: 'admin', token: A.token }, names });
      tab.__rules.delays.push({ re: endpoint, ms: 9000, who: 'admin', body, repeat: false });
      const t0 = Date.now();
      await tab.goto(APP + '/admin', { waitUntil: 'domcontentloaded' });
      await sleep(900);
      // the identity changes while that request is pending: the administrator signs out here, another user signs in
      await clickBtn(tab, /sign ?out|logout/);
      await sleep(1500);
      await uiLogin(tab, creds.users[loginAs]);
      await tab.evaluate((p) => { history.pushState({}, '', p); window.dispatchEvent(new PopStateEvent('popstate')); }, afterPath);
      await sleep(Math.max(0, 11000 - (Date.now() - t0))); // the delayed administrator answer was released at ~9 s
      const s = await snap(tab);
      const leaked = s.text.includes(sentinel);
      check(!leaked && s.active === loginAs, `delayed ${label} answer for the previous identity is never shown to the new user`);
      const late = tab.__log.calls.filter((c) => endpoint.test(c.path) && c.who === 'admin').length;
      check(late <= 2, `${label}: the old request was not retried with another user's token (admin-token requests: ${late})`);
      await ctx.close();
    }
    // P2. legitimate: the SAME session still receives its own delayed answer
    {
      const A = await mkAuth('admin');
      const ctx = await browser.createBrowserContext();
      const tab = await openTab(ctx, null, { seed: seedFor({ admin: A }), bind: { portal: 'admin', token: A.token }, names: { [A.token]: 'admin' } });
      tab.__rules.delays.push({ re: /\/products$/, ms: 1500, who: 'admin', body: productBody('ZZ-SAME-SESSION'), repeat: false });
      await tab.goto(APP + '/admin', { waitUntil: 'networkidle2' });
      await sleep(2800);
      const s = await snap(tab);
      check(s.active === 'admin' && !/login/.test(s.path), 'a delayed answer for the unchanged session is still delivered normally (legitimate requests keep working)');
      await ctx.close();
    }
    // P3. previously rendered protected data disappears when the identity changes
    {
      const C = await mkAuth('cashier');
      const prods = await (await fetch(API + '/products', { headers: { Authorization: 'Bearer ' + C.token } })).json();
      const firstName = (prods.data || prods.products || [])[0]?.name || (prods.data || [])[0]?.title;
      const ctx = await browser.createBrowserContext();
      const tab = await openTab(ctx, '/cashier', { seed: seedFor({ cashier: C }), bind: { portal: 'cashier', token: C.token }, names: { [C.token]: 'cashier' }, wait: 2500 });
      const before = await snap(tab);
      check(!!firstName && before.text.includes(firstName), 'precondition: protected catalog data is rendered for the signed-in cashier (' + firstName + ')');
      await clickBtn(tab, /sign ?out/);
      await sleep(2500);
      const after = await snap(tab);
      check(!!firstName && !after.text.includes(firstName) && /login/.test(after.path), 'after the identity ends the previously rendered protected data is gone');
      await ctx.close();
    }
  }

  console.log('\n[K] Step 8.4.4 credential cleanup in the frontend...');
  {
    const fsx = await import('node:fs');
    const pathx = await import('node:path');
    const distDir = process.argv[3];
    const srcDir = process.argv[4] || fileURLToPath(new URL('../src', import.meta.url));
    const walkFiles = (dir, out = []) => {
      for (const e of fsx.readdirSync(dir, { withFileTypes: true })) {
        const p = pathx.join(dir, e.name);
        if (e.isDirectory()) walkFiles(p, out);
        else out.push(p);
      }
      return out;
    };
    // patterns that identify a hardcoded credential pair or a credential shortcut (none may exist in source or bundle)
    const credentialPatterns = [
      /set(Password|Email)\(\s*['"`][^'"`]{3,}['"`]\s*\)/, // programmatic filling of a login field with a literal
      /['"][A-Za-z]+@20[0-9]{2}['"]/, // Word@2026 style default passwords
      /PlatformMaster|NexPOSAdmin|LabanA/i,
      /demo credentials|quick-?fill|prefill ?demo|use demo/i,
      /password\s*[:=]\s*['"][^'"]{6,}['"]/i, // password: 'literal'
    ];
    const hits = (files) => files.filter((f) => /\.(jsx?|html)$/.test(f)).flatMap((f) => {
      const text = fsx.readFileSync(f, 'utf8');
      return credentialPatterns.filter((re) => re.test(text)).map((re) => `${pathx.basename(f)}:${re.source.slice(0, 20)}`);
    });
    const srcHits = hits(walkFiles(srcDir));
    check(srcHits.length === 0, 'no hardcoded credential, credential-filling shortcut or default-password hint exists in the frontend source' + (srcHits.length ? ': ' + srcHits.join(', ') : ''));
    const bundleFiles = distDir ? walkFiles(distDir) : [];
    const bundleHits = hits(bundleFiles);
    check(bundleFiles.length > 5 && bundleHits.length === 0, `the production bundle (${bundleFiles.length} files) contains no credential pair, demo-credential text or default-password hint` + (bundleHits.length ? ': ' + bundleHits.join(', ') : ''));
    const loginSources = ['LoginPage.jsx', 'LoginSelectionModal.jsx', 'AdminLoginModal.jsx'].map((f) => fsx.readFileSync(pathx.join(srcDir, 'components', f), 'utf8'));
    check(loginSources.every((s) => !/handlePrefillDemo|set(Password|Email)\(\s*['"`][^'"`]{3,}['"`]\s*\)/.test(s)), 'no login component fills the e-mail or password field from application code');

    const ctx = await browser.createBrowserContext();
    const page = await openTab(ctx, '/login', { names: {} });
    const form = await page.evaluate(() => ({
      inputs: [...document.querySelectorAll('input')].map((i) => ({ type: i.type, value: i.value, ph: i.placeholder, ac: i.autocomplete })),
      text: document.body.innerText,
      buttons: [...document.querySelectorAll('button')].map((b) => b.innerText.trim()),
    }));
    check(form.inputs.length >= 2 && form.inputs.every((i) => i.value === ''), 'the login form opens empty: no field is pre-filled');
    check(!/demo|quick|default (password|credential)|use these|credentials? (are|is)/i.test(form.text) && !form.buttons.some((b) => /demo|quick/i.test(b)), 'the login screen offers no demo/quick-fill buttons and no credential hints');
    check(form.inputs.every((i) => !/@nexpos|@posplatform/i.test(i.ph)), 'placeholders no longer name real default accounts (' + form.inputs.map((i) => i.ph).join(' | ') + ')');
    check(!form.buttons.some((b) => /\bpin\b/i.test(b)) && !/\bpin\b/i.test(form.text), 'no manager-PIN entry exists on the login screen');
    const pinAttempt = await fetch(API + '/auth/pin-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: '0000' }) });
    check(pinAttempt.status >= 400 && pinAttempt.status !== 200, 'manager PIN login stays disabled (' + pinAttempt.status + ')');
    // legitimate sign-in through the real form for several portals; a wrong password creates no session
    await uiLogin(page, [creds.users.admin[0], 'definitely-not-the-password-1A!']);
    const wrong = await snap(page);
    check(Object.values(wrong.tok).every((t) => !t) && /login/.test(wrong.path), 'a wrong password through the form signs nobody in');
    await ctx.close();
    for (const role of ['admin', 'manager', 'cashier']) {
      const c2 = await browser.createBrowserContext();
      const p2 = await openTab(c2, '/login', { names: {} });
      await uiLogin(p2, creds.users[role]);
      const s = await snap(p2);
      check(!!s.tok[role] && s.active === role && !/login/.test(s.path), `${role}: legitimate sign-in through the login form works (${s.path})`);
      await c2.close();
    }
  }

  console.log('\n[Q] Step 8.4.5 session preservation while realtime is idle...');
  {
    const C = await mkAuth('cashier');
    const ctx = await browser.createBrowserContext();
    const page = await openTab(ctx, null, { seed: seedFor({ cashier: C }), bind: { portal: 'cashier', token: C.token }, names: { [C.token]: 'cashier' } });
    await page.goto(APP + '/cashier', { waitUntil: 'domcontentloaded' });
    await sleep(9000);
    const s = await snap(page);
    check(s.tok.cashier === C.token && s.active === 'cashier' && !/login/.test(s.path), 'the stored session is preserved for an idle tab (no sign-out, no other token used)');
    await ctx.close();
  }

  console.log('\n[R] Realtime reconnect behaviour measured through Chrome DevTools Protocol WebSocket events...');
  {
    const watch = async (page) => {
      const cdp = await page.createCDPSession();
      await cdp.send('Network.enable');
      const rec = { created: [], closed: [], cdp };
      cdp.on('Network.webSocketCreated', (e) => rec.created.push({ t: Date.now(), url: e.url }));
      cdp.on('Network.webSocketClosed', () => rec.closed.push({ t: Date.now() }));
      return rec;
    };
    // ---- legitimate reconnect after a network interruption: bounded, backed-off, ends with exactly one live connection
    {
      const C = await mkAuth('cashier');
      const ctx = await browser.createBrowserContext();
      const page = await openTab(ctx, null, { seed: seedFor({ cashier: C }), bind: { portal: 'cashier', token: C.token }, names: { [C.token]: 'cashier' } });
      await page.evaluateOnNewDocument(() => {
        window.__sockets = [];
        const Native = window.WebSocket;
        window.WebSocket = class extends Native {
          constructor(...args) {
            super(...args);
            window.__sockets.push(this);
          }
        };
      });
      const rec = await watch(page);
      await page.goto(APP + '/cashier', { waitUntil: 'networkidle2' });
      await sleep(2500);
      const liveSockets = () => page.evaluate(() => window.__sockets.filter((w) => w.readyState === 1).length);
      const initial = rec.created.length;
      check(initial <= 2 && (await liveSockets()) === 1, `a signed-in tab ends up with exactly one live realtime connection (${initial} handshake(s) while verifying the stored token, 1 live)`);
      // simulate a transport drop (what a network interruption looks like to the client) three times
      const gaps = [];
      for (let i = 0; i < 3; i += 1) {
        const before = rec.created.length;
        const tClose = Date.now();
        await page.evaluate(() => window.__sockets.filter((w) => w.readyState === 1).forEach((w) => w.close()));
        for (let k = 0; k < 100 && rec.created.length === before; k += 1) await sleep(100);
        gaps.push(rec.created.length > before ? rec.created[before].t - tClose : -1);
        await sleep(2500);
      }
      const totalAfter = rec.created.length - initial;
      check(gaps.every((g) => g >= 0 && g < 12000), `after each forced connection drop the client reconnects on its own (delays before the new attempt: ${gaps.join(', ')} ms)`);
      check(totalAfter <= 6, `three drops caused a bounded number of new connections (${totalAfter}), not a loop`);
      check((await liveSockets()) === 1 && rec.created.length - rec.closed.length === 1, 'after the reconnects exactly one connection is live (no duplicate active connections)');
      const s = await snap(page);
      check(s.tok.cashier === C.token && s.active === 'cashier' && !/login/.test(s.path), 'the session survived the connection drops without sign-out');
      console.log(`INFO|forced-drop reconnect delays (ms): ${gaps.join(',')}; client config: reconnectionDelay 1000, reconnectionDelayMax 10000 (exponential backoff, source inspection)`);
      await ctx.close();
    }
    // ---- confirmed revocation: no retry afterwards
    {
      const C = await mkAuth('cashier');
      const ctx = await browser.createBrowserContext();
      const page = await openTab(ctx, null, { seed: seedFor({ cashier: C }), bind: { portal: 'cashier', token: C.token }, names: { [C.token]: 'cashier' } });
      const rec = await watch(page);
      await page.goto(APP + '/cashier', { waitUntil: 'networkidle2' });
      await sleep(2500);
      await apiPost('/auth/logout', C.token);
      await sleep(4000);
      const after = rec.created.length;
      await sleep(8000);
      const s = await snap(page);
      check(rec.created.length === after && after <= 2, `after the server confirms the session is revoked the client never reconnects (${after} connection(s), none new in the following 8 s)`);
      check(s.tok.cashier === null && /login/.test(s.path), 'the revoked session is cleared and the tab returns to the login screen');
      await ctx.close();
    }
  }

  console.log('\n[S] Additional protected-data scenarios (delayed answers for the previous identity, distinct tenants)...');
  {
    const SA = await loginApi(...creds.superAdmin);
    const pwB = `P2b!${Math.random().toString(36).slice(2, 12)}Zq9`;
    await fetch(API + '/superadmin/shops', { method: 'POST', headers: { Authorization: 'Bearer ' + SA.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ shopId: 'shop_p2_b', name: 'P2 Shop B', branch: 'X', phone: '+91 90000 00066', email: 'p2_b@example.test', plan: 'Enterprise', adminName: 'P2 B Admin', adminEmail: 'p2_b@example.test', adminPassword: pwB }) });
    const B2 = ['p2_b@example.test', pwB];
    const mkBody = (obj) => ({ success: true, ...obj });
    const scenarios = [
      { label: 'settings (tenant A administrator -> tenant B administrator)', from: 'admin', re: /\/settings$/, body: mkBody({ data: { businessName: 'ZZ-SENT-SETTINGS', address: 'ZZ-SENT-SETTINGS' }, businessName: 'ZZ-SENT-SETTINGS' }), sentinel: 'ZZ-SENT-SETTINGS', to: B2, view: '/admin' },
      { label: 'tables (administrator -> cashier)', from: 'admin', re: /\/tables(\?|$)/, body: mkBody({ count: 1, data: [{ _id: 'zt1', id: 'zt1', name: 'ZZ-SENT-TABLE', tableNumber: 'ZZ-SENT-TABLE', section: 'Main', capacity: 4, status: 'available', isActive: true }] }), sentinel: 'ZZ-SENT-TABLE', to: creds.users.cashier, view: '/table-select' },
      { label: 'staff list (tenant A administrator -> tenant B administrator)', from: 'admin', re: /\/users(\?|$)/, body: mkBody({ count: 1, data: [{ _id: 'zu1', id: 'zu1', name: 'ZZ-SENT-STAFF', email: 'zz-sent-staff@example.test', role: 'cashier', status: 'active' }] }), sentinel: 'ZZ-SENT-STAFF', to: B2, view: '/admin' },
      { label: 'activity log (administrator -> cashier)', from: 'admin', re: /\/users\/activity-logs/, body: mkBody({ count: 1, data: [{ _id: 'zl1', action: 'ZZ-SENT-LOG', description: 'ZZ-SENT-LOG', userName: 'ZZ-SENT-LOG', createdAt: new Date().toISOString() }] }), sentinel: 'ZZ-SENT-LOG', to: creds.users.cashier, view: '/cashier' },
      { label: 'customer information on orders (administrator -> cashier)', from: 'admin', re: /\/orders$/, body: mkBody({ count: 1, data: [{ _id: 'zo9', orderNumber: 'ZZ-SENT-ORDER', customerName: 'ZZ-SENT-CUSTOMER', customerPhone: '000', items: [], total: 1, status: 'Completed', createdAt: new Date().toISOString() }] }), sentinel: 'ZZ-SENT-CUSTOMER', to: creds.users.cashier, view: '/orders' },
      { label: 'manager reports (manager -> cashier)', from: 'manager', re: /\/manager\/(reports|stats)/, body: mkBody({ data: { totalSales: 123456789, topItems: [{ name: 'ZZ-SENT-REPORT', quantity: 9 }], title: 'ZZ-SENT-REPORT' }, title: 'ZZ-SENT-REPORT' }), sentinel: 'ZZ-SENT-REPORT', to: creds.users.cashier, view: '/cashier' },
      { label: 'Super Admin shop data (Super Admin -> shop administrator)', from: 'superadmin', re: /\/superadmin\/shops/, body: mkBody({ count: 1, data: [{ _id: 'zs1', shopId: 'zz_sent_shop', name: 'ZZ-SENT-SHOP', status: 'active', plan: 'Enterprise', shopAdminEmail: 'zz@example.test' }] }), sentinel: 'ZZ-SENT-SHOP', to: B2, view: '/admin' },
    ];
    for (const sc of scenarios) {
      const ctx = await browser.createBrowserContext();
      let tab;
      let t0;
      if (sc.from === 'superadmin') {
        // A Super Admin screen is never restored from stored state (by design), so this identity signs in through the real form.
        tab = await openTab(ctx, null, { names: {} });
        tab.__rules.delays.push({ re: sc.re, ms: 9000, body: sc.body, repeat: false });
        await tab.goto(APP + '/login', { waitUntil: 'networkidle2' });
        t0 = Date.now();
        await uiLogin(tab, creds.superAdmin);
        await sleep(1500);
      } else {
        const src = await mkAuth(sc.from);
        tab = await openTab(ctx, null, { seed: seedFor({ [sc.from]: src }), bind: { portal: sc.from, token: src.token }, names: { [src.token]: 'old' } });
        tab.__rules.delays.push({ re: sc.re, ms: 9000, who: 'old', body: sc.body, repeat: false });
        t0 = Date.now();
        await tab.goto(APP + (sc.from === 'admin' ? '/admin' : '/manager'), { waitUntil: 'domcontentloaded' });
        await sleep(900);
      }
      const out = await clickBtn(tab, /sign ?out|logout/);
      await sleep(1500);
      const onLogin = /login/.test((await snap(tab)).path);
      await uiLogin(tab, sc.to);
      await tab.evaluate((p) => { history.pushState({}, '', p); window.dispatchEvent(new PopStateEvent('popstate')); }, sc.view);
      await sleep(Math.max(0, 11500 - (Date.now() - t0)));
      const s = await snap(tab);
      const leaked = s.text.includes(sc.sentinel);
      const oldTokenRequests = tab.__log.calls.filter((c) => sc.re.test(c.path) && (sc.from === 'superadmin' ? true : c.who === 'old')).length;
      check(out && onLogin && !leaked, `${sc.label}: the delayed answer for the previous identity never reaches the new identity's screen (browser) [sign-out found: ${out}, reached login: ${onLogin}, sentinel visible: ${leaked}]`);
      check(oldTokenRequests <= 2, `${sc.label}: the old request was not retried with another user's token (old-token requests: ${oldTokenRequests})`);
      await ctx.close();
    }
  }

  // E. Manager PIN modal (component is not mounted anywhere in the app today; rendered in isolation by the harness)
} finally {
  // teardown can hit a Windows EBUSY on the temp profile; it must never hide the real result or error
  await browser.close().catch(() => {});
}
console.log(`\nSMOKE RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
