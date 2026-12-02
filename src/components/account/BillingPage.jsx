import React, { useState, useEffect } from 'react';
import { fetchSubscription, upgradeSubscription, fetchInvoices } from '../../services/api';

export default function BillingPage({ token }) {
  const [subscription, setSubscription] = useState(null);
  const [availablePlans, setAvailablePlans] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [upgradingPlan, setUpgradingPlan] = useState(null);
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, plan: null });

  const loadBillingData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const subRes = await fetchSubscription(token);
      if (subRes && subRes.subscription) {
        setSubscription(subRes.subscription);
        setAvailablePlans(subRes.availablePlans || []);
        setInvoices(subRes.invoices || []);
      }
    } catch (err) {
      console.error('Failed to load billing details:', err);
      setError(err.message || 'Unable to load subscription details.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadBillingData();
  }, [token]);

  const handleUpgradePlan = async (planName) => {
    setUpgradingPlan(planName);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await upgradeSubscription(planName, token);
      if (res.success) {
        setSuccessMsg(res.message || `Successfully switched to ${planName} plan!`);
        await loadBillingData();
      }
    } catch (err) {
      setError(err.message || 'Plan upgrade failed.');
    } finally {
      setUpgradingPlan(null);
      setConfirmModal({ isOpen: false, plan: null });
    }
  };

  const handleDownloadInvoice = (inv) => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(inv, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${inv.id}_receipt.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setSuccessMsg(`Invoice ${inv.id} downloaded successfully.`);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <svg className="w-5 h-5 animate-spin text-orange-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
          <span>Loading billing and plan details...</span>
        </div>
      </div>
    );
  }

  const currentPlan = subscription?.plan || 'Professional';

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Top Banner / Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Billing &amp; Subscription</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage your store license, tier features, renewal dates, and payment receipts
          </p>
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center justify-between">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="text-emerald-600">×</button>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-rose-600">×</button>
        </div>
      )}

      {/* SECTION 1: CURRENT PLAN OVERVIEW CARD */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <h2 className="text-sm font-bold text-slate-900">Current Subscription</h2>
          </div>
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
            {subscription?.status || 'Active'}
          </span>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Plan Name</span>
            <div className="flex items-baseline gap-2">
              <h3 className="text-2xl font-black text-slate-900">{subscription?.plan || 'Professional'}</h3>
              <span className="text-sm font-semibold text-slate-500">
                ${subscription?.amount || '59'}/mo
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Billed {subscription?.billingCycle || 'Monthly'} via {subscription?.paymentMethod || 'Card ending in 4242'}
            </p>
          </div>

          <div className="space-y-2 border-y md:border-y-0 md:border-x border-slate-100 py-4 md:py-0 md:px-6">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Start Date:</span>
              <span className="font-semibold text-slate-800">{subscription?.startDate || '2026-01-01'}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Next Billing Date:</span>
              <span className="font-semibold text-slate-800">{subscription?.nextBillingDate || '2026-04-01'}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Auto Renewal:</span>
              <span className="font-semibold text-emerald-600">Enabled</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Register Licenses:</span>
              <span className="font-bold text-slate-800">Unlimited Active</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Inventory Sync:</span>
              <span className="font-bold text-emerald-600">Real-Time Connected</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">AI Assistant:</span>
              <span className="font-bold text-purple-600">Lio Copilot Active</span>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: AVAILABLE PLANS (UPGRADE / DOWNGRADE) */}
      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Available Plans &amp; Tiers</h2>
          <p className="text-xs text-slate-500">Select the plan that fits your branch count and transaction volume</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {availablePlans.map((p) => {
            const isCurrent = p.name.toLowerCase() === currentPlan.toLowerCase();
            return (
              <div
                key={p.id}
                className={`rounded-xl border p-5 flex flex-col justify-between transition-all ${
                  isCurrent
                    ? 'border-orange-500 bg-orange-50/20 shadow-xs ring-1 ring-orange-500'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-base font-bold text-slate-900">{p.name}</h3>
                    {isCurrent && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-800">
                        Current Plan
                      </span>
                    )}
                    {p.popular && !isCurrent && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-white">
                        Recommended
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-500 mb-4 min-h-[36px]">{p.description}</p>

                  <div className="flex items-baseline gap-1 mb-5">
                    <span className="text-3xl font-black text-slate-900">${p.price}</span>
                    <span className="text-xs font-semibold text-slate-400">/{p.period}</span>
                  </div>

                  <div className="space-y-2 border-t border-slate-100 pt-4 mb-6">
                    {p.features.map((feat, fi) => (
                      <div key={fi} className="flex items-start gap-2 text-xs text-slate-700">
                        <span className="text-orange-600 font-bold shrink-0">✓</span>
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  {isCurrent ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 text-xs font-semibold rounded-md border border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed text-center"
                    >
                      Active on This Store
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmModal({ isOpen: true, plan: p })}
                      disabled={upgradingPlan === p.name}
                      className="w-full py-2 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-2xs cursor-pointer text-center"
                    >
                      {upgradingPlan === p.name ? 'Updating Plan...' : `Switch to ${p.name}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: INVOICE HISTORY */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Billing History &amp; Invoices</h2>
            <p className="text-xs text-slate-500">Download previous transaction invoices and tax receipts</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-6 py-3">Invoice Number</th>
                <th className="px-6 py-3">Billing Date</th>
                <th className="px-6 py-3">Period</th>
                <th className="px-6 py-3">Payment Method</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-6 py-3.5 font-mono font-bold text-slate-900">{inv.id}</td>
                  <td className="px-6 py-3.5 text-slate-600">{inv.date}</td>
                  <td className="px-6 py-3.5 text-slate-700 font-medium">{inv.period}</td>
                  <td className="px-6 py-3.5 text-slate-600">{inv.method}</td>
                  <td className="px-6 py-3.5 font-bold text-slate-900">{inv.formattedAmount}</td>
                  <td className="px-6 py-3.5">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {inv.status}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleDownloadInvoice(inv)}
                      className="text-xs font-semibold text-orange-600 hover:text-orange-700 hover:underline cursor-pointer"
                    >
                      Download PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Plan Upgrade Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 font-bold">
                ★
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Switch to {confirmModal.plan?.name} Plan?
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Your store subscription will immediately update to the {confirmModal.plan?.name} tier at ${confirmModal.plan?.price}/month.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmModal({ isOpen: false, plan: null })}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleUpgradePlan(confirmModal.plan?.name)}
                className="px-4 py-2 text-xs font-semibold text-white bg-orange-600 rounded-md hover:bg-orange-700 transition-colors cursor-pointer"
              >
                Confirm &amp; Update Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
