import { useState, useEffect, useCallback } from 'react';
import { verifyManagerPin } from '../services/api';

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
      setError(err.message || 'Incorrect PIN. Default is 1234.');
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
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/70 p-3 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl transition-all"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-100 text-xl shadow-xs">
              🔐
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Manager Verification
              </h2>
              <p className="text-[11px] font-medium text-slate-500">
                Quick 4-digit PIN to {actionLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-xs font-bold text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-all active:scale-95"
            onClick={onClose}
            title="Cancel"
          >
            ✕
          </button>
        </div>

        {/* PIN Dots Display */}
        <div className="my-5 flex flex-col items-center gap-3">
          <div className="flex items-center justify-center gap-4">
            {[0, 1, 2, 3].map((index) => {
              const hasDigit = pin.length > index;
              return (
                <div
                  key={index}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 text-xl font-black transition-all ${
                    hasDigit
                      ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-xs scale-105'
                      : 'border-slate-200 bg-slate-50 text-slate-300'
                  }`}
                >
                  {hasDigit ? '●' : ''}
                </div>
              );
            })}
          </div>

          {/* Quick PIN Info Badge */}
          <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
            <span>💡</span>
            <span>Default PIN: <strong className="text-blue-600">1234</strong></span>
          </div>

          {/* Error Message */}
          {error && (
            <div className="w-full rounded-xl border border-red-200 bg-red-50 p-2.5 text-center text-xs font-semibold text-red-700">
              ⚠️ {error}
            </div>
          )}

          {/* Verifying Indicator */}
          {isVerifying && (
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-600">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
              <span>Verifying PIN...</span>
            </div>
          )}
        </div>

        {/* On-Screen Touch Keypad */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <button
              key={num}
              type="button"
              disabled={isVerifying || pin.length >= 4}
              onClick={() => handleDigitClick(num)}
              className="cursor-pointer flex h-14 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-lg font-black text-slate-800 shadow-2xs transition-all hover:bg-white hover:border-blue-500 hover:text-blue-600 hover:shadow-sm active:scale-95 disabled:opacity-50"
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
            className="cursor-pointer flex h-14 items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-xs font-bold text-slate-600 shadow-2xs transition-all hover:bg-slate-200 hover:text-slate-900 active:scale-95 disabled:opacity-40"
            title="Backspace (double-click to clear)"
          >
            ⌫ Clear
          </button>

          {/* Zero */}
          <button
            type="button"
            disabled={isVerifying || pin.length >= 4}
            onClick={() => handleDigitClick(0)}
            className="cursor-pointer flex h-14 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-lg font-black text-slate-800 shadow-2xs transition-all hover:bg-white hover:border-blue-500 hover:text-blue-600 hover:shadow-sm active:scale-95 disabled:opacity-50"
          >
            0
          </button>

          {/* Unlock Submit */}
          <button
            type="button"
            disabled={isVerifying || pin.length !== 4}
            onClick={() => handleSubmit(pin)}
            className="cursor-pointer flex h-14 items-center justify-center rounded-2xl bg-blue-600 text-xs font-bold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-95 disabled:opacity-40"
          >
            ✓ Unlock
          </button>
        </div>

        {/* Alternative: Admin Email & Password login */}
        <div className="mt-5 border-t border-slate-100 pt-3 text-center">
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onSwitchToAdminLogin) onSwitchToAdminLogin();
            }}
            className="cursor-pointer text-xs font-bold text-slate-500 hover:text-blue-600 transition-colors"
          >
            Sign in with Admin Email &amp; Password instead &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
