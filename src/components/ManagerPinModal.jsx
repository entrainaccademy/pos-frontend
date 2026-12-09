import { useState, useEffect, useCallback } from 'react';
import { verifyManagerPin } from '../services/api';

// Manager PIN unlock is temporarily disabled (security hardening, Step 8.4.2). The per-staff PIN redesign
// (Step 8.5) re-enables it. While false the modal only explains this and offers the email/password login.
const PIN_UNLOCK_ENABLED = false;

export default function ManagerPinModal({
  isOpen,
  onClose,
  onPinVerified,
  onSwitchToAdminLogin,
  actionLabel = 'Manage Menu',
}) {
  const [pin, setPin] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState(null);

  // Reset PIN when modal opens
  useEffect(() => {
    if (isOpen) {
      setPin('');
      setError(null);
      setIsVerifying(false);
    }
  }, [isOpen]);

  const handleDigitClick = (digit) => {
    if (pin.length < 4) {
      setError(null);
      setPin((prev) => prev + String(digit));
    }
  };

  const handleBackspace = () => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setError(null);
    setPin('');
  };

  const handleSubmit = useCallback(async (pinToSubmit = pin) => {
    if (!PIN_UNLOCK_ENABLED) return;
    if (pinToSubmit.length !== 4) {
      setError('Please enter a 4-digit PIN.');
      return;
    }

    setIsVerifying(true);
    setError(null);

    try {
      const data = await verifyManagerPin(pinToSubmit);
      if (data && data.token) {
        onPinVerified(data.token, data.admin || { role: 'admin', name: 'Counter Manager' });
      }
    } catch (err) {
      setError(err.message || 'Incorrect PIN.');
      setPin('');
    } finally {
      setIsVerifying(false);
    }
  }, [pin, onPinVerified]);

  // Auto-submit when 4th digit is entered
  useEffect(() => {
    if (pin.length === 4) {
      handleSubmit(pin);
    }
  }, [pin, handleSubmit]);

  // Physical keyboard support
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (!PIN_UNLOCK_ENABLED && e.key !== 'Escape') return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigitClick(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (pin.length === 4) handleSubmit(pin);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, pin, handleSubmit, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/40 p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xs rounded-lg border border-slate-200 bg-white p-5 shadow-xl transition-all select-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Manager Verification
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {PIN_UNLOCK_ENABLED ? `Enter 4-digit PIN to ${actionLabel}` : 'PIN unlock is temporarily unavailable'}
            </p>
          </div>
          <button
            type="button"
            className="cursor-pointer flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-xs font-semibold text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors"
            onClick={onClose}
            title="Cancel"
          >
            ✕
          </button>
        </div>

        {!PIN_UNLOCK_ENABLED && (
          <div
            className="my-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-center text-xs font-medium text-amber-800"
            role="alert"
            data-testid="pin-unlock-disabled"
          >
            Manager PIN unlock is temporarily disabled. Please sign in with your email and password to {actionLabel.toLowerCase()}.
          </div>
        )}

        {PIN_UNLOCK_ENABLED && (<>
        {/* PIN Dots Display */}
        <div className="my-4 flex flex-col items-center gap-2.5">
          <div className="flex items-center justify-center gap-2.5">
            {[0, 1, 2, 3].map((index) => {
              const hasDigit = pin.length > index;
              return (
                <div
                  key={index}
                  className={`flex h-10 w-10 items-center justify-center rounded-md border text-lg font-bold transition-all ${
                    hasDigit
                      ? 'border-orange-500 bg-orange-50 text-orange-600'
                      : 'border-slate-300 bg-slate-50 text-slate-300'
                  }`}
                >
                  {hasDigit ? '●' : ''}
                </div>
              );
            })}
          </div>

          {/* Error Message */}
          {error && (
            <div className="w-full rounded-md border border-red-200 bg-red-50 p-2 text-center text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {/* Verifying Indicator */}
          {isVerifying && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-orange-600">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-orange-600 border-t-transparent" />
              <span>Verifying...</span>
            </div>
          )}
        </div>

        {/* On-Screen Touch Keypad */}
        <div className="grid grid-cols-3 gap-1.5 pt-1">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <button
              key={num}
              type="button"
              disabled={isVerifying || pin.length >= 4}
              onClick={() => handleDigitClick(num)}
              className="cursor-pointer flex h-10 items-center justify-center rounded-md border border-slate-200 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50 hover:border-slate-300 transition-colors disabled:opacity-40"
            >
              {num}
            </button>
          ))}

          {/* Clear / Backspace */}
          <button
            type="button"
            disabled={isVerifying || pin.length === 0}
            onClick={handleBackspace}
            onDoubleClick={handleClear}
            className="cursor-pointer flex h-10 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-xs font-medium text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors disabled:opacity-40"
            title="Backspace (double-click to clear)"
          >
            Clear
          </button>

          {/* Zero */}
          <button
            type="button"
            disabled={isVerifying || pin.length >= 4}
            onClick={() => handleDigitClick(0)}
            className="cursor-pointer flex h-10 items-center justify-center rounded-md border border-slate-200 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50 hover:border-slate-300 transition-colors disabled:opacity-40"
          >
            0
          </button>

          {/* Unlock Submit */}
          <button
            type="button"
            disabled={isVerifying || pin.length !== 4}
            onClick={() => handleSubmit(pin)}
            className="cursor-pointer flex h-10 items-center justify-center rounded-md bg-orange-500 text-xs font-medium text-white hover:bg-orange-600 transition-colors shadow-2xs disabled:opacity-40"
          >
            Unlock
          </button>
        </div>

        </>)}

        {/* Alternative: Admin Email & Password login */}
        <div className="mt-4 border-t border-slate-100 pt-3 text-center">
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onSwitchToAdminLogin) onSwitchToAdminLogin();
            }}
            className="cursor-pointer text-xs font-medium text-slate-500 hover:text-orange-600 transition-colors"
          >
            Sign in with Email &amp; Password &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
