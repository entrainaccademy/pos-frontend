import React, { Component, lazy, Suspense } from 'react';

const RELOAD_FLAG_PREFIX = 'nexpos_chunk_reload_';

function isChunkLoadError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    msg.includes('dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('chunkloaderror') ||
    msg.includes('loading chunk')
  );
}

/**
 * Resilient React.lazy wrapper:
 * 1) Retries transient network blips once after a brief delay.
 * 2) If a hashed chunk vanished after a new deployment, performs a single guarded page reload.
 * 3) Clears any reload marker on successful load so subsequent updates remain recoverable.
 */
export function lazyWithRetry(importer, chunkKey = 'chunk') {
  const storageKey = `${RELOAD_FLAG_PREFIX}${chunkKey}`;

  return lazy(async () => {
    try {
      const mod = await importer();
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.removeItem(storageKey);
        } catch {
          // Ignore storage quota / privacy mode errors
        }
      }
      return mod;
    } catch (firstErr) {
      if (isChunkLoadError(firstErr)) {
        // Retry once after short delay in case of transient network interruption
        await new Promise((r) => setTimeout(r, 180));
        try {
          const retryMod = await importer();
          if (typeof window !== 'undefined') {
            try {
              window.sessionStorage.removeItem(storageKey);
            } catch {
              // ignore
            }
          }
          return retryMod;
        } catch (secondErr) {
          if (typeof window !== 'undefined') {
            try {
              const alreadyReloaded = window.sessionStorage.getItem(storageKey) === '1';
              if (!alreadyReloaded && isChunkLoadError(secondErr)) {
                window.sessionStorage.setItem(storageKey, '1');
                window.location.reload();
                return new Promise(() => {});
              }
            } catch {
              // ignore
            }
          }
          throw secondErr;
        }
      }
      throw firstErr;
    }
  });
}

export class LazyLoadErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error) {
    console.warn('[LAZY_BOUNDARY] Module load error:', error?.message || error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[260px] flex-col items-center justify-center p-6 text-center bg-slate-50 text-slate-800">
          <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900">Unable to load view</h3>
            <p className="mt-1.5 text-xs text-slate-500">
              A connection interruption or app update prevented this section from loading.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, error: null })}
                className="h-8 rounded-md bg-orange-500 px-3 text-xs font-medium text-white hover:bg-orange-600 cursor-pointer"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export function PortalLoadingFallback({ label = 'Loading workspace...' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-slate-700 font-sans antialiased">
      <div className="inline-block h-7 w-7 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
      <p className="mt-3 text-xs font-medium text-slate-500">{label}</p>
    </div>
  );
}

export function TabLoadingFallback() {
  return (
    <div className="flex min-h-[240px] flex-col items-center justify-center p-6 text-slate-600">
      <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
    </div>
  );
}

export function LazyBoundary({ fallback, resetKey, children }) {
  return (
    <LazyLoadErrorBoundary key={resetKey}>
      <Suspense fallback={fallback ?? <PortalLoadingFallback />}>
        {children}
      </Suspense>
    </LazyLoadErrorBoundary>
  );
}
