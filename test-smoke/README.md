# Browser smoke tests (real Chrome, isolated stack)

These scripts drive the production frontend build in a real browser against a throw-away backend: a temporary in-memory
MongoDB, synthetic accounts and random passwords. They never touch Atlas, a real `.env`, or production data, and they contain no
real credentials (every account is created by the isolated stack at run time).

They are **not** part of `npm test`, and `puppeteer-core` is deliberately **not** a dependency of this project.

## Prerequisites

- Node 20+ and the backend dependencies installed (`backend/node_modules`, which provides `mongodb-memory-server`).
- Google Chrome. The scripts look for `C:/Program Files/Google/Chrome/Application/chrome.exe`; set `CHROME_PATH` for any other location.
- `puppeteer-core`, installed only for a run and without touching any `package.json`:

```
cd frontend/test-smoke
npm install --no-save puppeteer-core
```

Optional overrides: `CHROME_PATH` (Chrome executable) and `BACKEND_DIR` (the backend folder; default is `../../backend`).

## Run

```
# 1. production bundle that talks to the isolated stack (port 5005)
cd frontend
$env:VITE_API_BASE_URL='http://localhost:5005/api'      # PowerShell; use "set VITE_API_BASE_URL=..." in cmd
npx vite build --outDir test-smoke/dist --emptyOutDir

# 2. isolated backend stack (port 5005) and a static server for the bundle (port 5180)
cd test-smoke
node stack.mjs ./creds.json            # leave running; wait until creds.json appears
node static.mjs ./dist 5180            # leave running

# 3. in a third terminal
node smoke.mjs ./creds.json ./dist ../src
```

`smoke.mjs` arguments: the credentials file written by `stack.mjs`, the bundle directory (scanned for credential strings), and the
frontend source directory (scanned the same way; default `../src`). **Restart `stack.mjs` before every run**: one scenario changes a test
user's password, and the sign-in checks create sessions.

## Memory-safe execution

The run needs roughly 1 GB free (Chrome, one in-memory MongoDB, two small Node processes).

- Run one thing at a time: never start this together with `npm test` in the backend or with another build.
- It uses a single browser instance; each scenario opens its own isolated context and closes it afterwards.
- Close other heavy applications first. If the operating system reports critically low memory it may terminate the run; the log then
  has no final `SMOKE RESULT` line. Treat that as an incomplete run, free memory and start again from step 2 (a fresh stack).
- When finished, stop `stack.mjs` and `static.mjs`. They leave only temporary folders named `pos-test-*` in the system temp directory,
  which can be deleted.

## What is in here

| File | Purpose |
|---|---|
| `stack.mjs` | starts an isolated backend (temporary single-node MongoDB replica set, because order cancellation needs transactions; random secrets; synthetic accounts) and writes `creds.json` |
| `static.mjs` | serves a built frontend directory |
| `smoke.mjs` | all scenarios: portal sessions, identity isolation, delayed logout/logout-all, stale responses, protected-data isolation, credential cleanup, realtime reconnects |

Generated artifacts (`dist/`, `creds.json`, `node_modules/`) must not be committed (see `.gitignore` in this folder).
