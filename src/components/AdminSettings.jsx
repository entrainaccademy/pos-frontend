import { useState, useEffect } from 'react';
import { fetchSettings, updateSettings } from '../services/api';

export default function AdminSettings({
  token,
  adminUser,
  onSettingsSaved,
}) {
  const [activeSection, setActiveSection] = useState('business'); // 'business' | 'tax' | 'printing'
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Form state
  const [formData, setFormData] = useState({
    businessName: 'NexPOS',
    address: 'Shop 4, Ground Floor, Food Street, Indiranagar, Bengaluru, Karnataka 560038',
    phone: '+91 98765 43210',
    email: 'orders@nexpos.com',
    gstin: '29ABCDE1234F1Z5',
    logoUrl: '',
    receiptFooter: 'Thank you for choosing NexPOS! Visit again.',
    gstEnabled: true,
    gstRate: 5,
    taxPricingType: 'exclusive', // 'exclusive' | 'inclusive'
    paperSize: '88mm', // '88mm' | '80mm' | '58mm'
    showGstin: true,
    showAddress: true,
    showPhone: true,
    showTokenOnReceipt: true,
    showFooterNote: true,
    enableTableBasedOrdering: false,
  });

  // Simulator sample price
  const [simulatedSubtotal, setSimulatedSubtotal] = useState(500);

  const effectiveToken =
    token ||
    (typeof window !== 'undefined'
      ? localStorage.getItem('laban_admin_token') || localStorage.getItem('laban_superadmin_token') || ''
      : '');

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const data = await fetchSettings(effectiveToken);
        if (data) {
          setFormData((prev) => ({
            ...prev,
            ...data,
          }));
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, [effectiveToken]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
    setSaveSuccess(false);
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    setErrorMessage('');
    setSaveSuccess(false);

    try {
      const updated = await updateSettings(formData, effectiveToken);
      setFormData((prev) => ({ ...prev, ...updated }));
      setSaveSuccess(true);
      window.dispatchEvent(new CustomEvent('laban_settings_updated', { detail: updated }));
      if (onSettingsSaved) {
        onSettingsSaved(updated);
      }
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save settings.');
    } finally {
      setIsSaving(false);
    }
  };

  // Tax Simulation Calculations
  const rate = Number(formData.gstRate) || 0;
  const isExclusive = formData.taxPricingType === 'exclusive';

  let simTax = 0;
  let simTotal = simulatedSubtotal;
  let simSubtotal = simulatedSubtotal;

  if (formData.gstEnabled && rate > 0) {
    if (isExclusive) {
      simTax = Math.round(simulatedSubtotal * (rate / 100) * 100) / 100;
      simTotal = Math.round((simulatedSubtotal + simTax) * 100) / 100;
    } else {
      simSubtotal = Math.round((simulatedSubtotal / (1 + rate / 100)) * 100) / 100;
      simTax = Math.round((simulatedSubtotal - simSubtotal) * 100) / 100;
      simTotal = simulatedSubtotal;
    }
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Store &amp; POS Settings
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure business information, GST taxation rules, and receipt printing formats.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving || isLoading}
          className="cursor-pointer self-start sm:self-auto inline-flex items-center gap-1.5 rounded-md bg-orange-500 px-3.5 py-1.5 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-orange-600 disabled:opacity-60"
        >
          {isSaving ? (
            <>
              <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
              </svg>
              <span>Saving...</span>
            </>
          ) : (
            <span>Save Changes</span>
          )}
        </button>
      </div>

      {saveSuccess && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-semibold">Settings updated successfully.</span>
            <span>Changes will apply immediately to all new bills.</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveSuccess(false)}
            className="cursor-pointer text-emerald-700 hover:text-emerald-900 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
          {errorMessage}
        </div>
      )}

      {/* Main Content Layout: Form Sections (Left) & Live Receipt Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Form (8 Cols) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {/* Section Navigation Tabs */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
            {[
              { id: 'business', label: 'Business & Billing' },
              { id: 'tax', label: 'Tax Settings' },
              { id: 'printing', label: 'Printing & Receipts' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`flex-1 cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeSection === tab.id
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* SECTION 1: BUSINESS & BILLING */}
          {activeSection === 'business' && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs space-y-4">
              <div className="border-b border-slate-200 pb-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Business &amp; Billing Profile
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  These details will appear on thermal customer bills, tax invoices, and reprints.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Store / Billing Trade Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.businessName}
                    onChange={(e) => handleChange('businessName', e.target.value)}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                    placeholder="e.g. NexPOS"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Outlet Physical Address *
                  </label>
                  <textarea
                    rows="2"
                    required
                    value={formData.address}
                    onChange={(e) => handleChange('address', e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                    placeholder="Shop address, street, landmark, city, pin code"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Counter Contact Phone *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.phone}
                      onChange={(e) => handleChange('phone', e.target.value)}
                      className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                      placeholder="+91 98765 43210"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Store Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => handleChange('email', e.target.value)}
                      className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                      placeholder="orders@nexpos.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    GSTIN / Tax Identification Number
                  </label>
                  <input
                    type="text"
                    value={formData.gstin}
                    onChange={(e) => handleChange('gstin', e.target.value.toUpperCase())}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-mono uppercase text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                    placeholder="29ABCDE1234F1Z5"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Receipt Footer Note
                  </label>
                  <input
                    type="text"
                    value={formData.receiptFooter}
                    onChange={(e) => handleChange('receiptFooter', e.target.value)}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                    placeholder="Thank you for visiting! Please visit again."
                  />
                </div>

                {/* Enable Table-Based Ordering Toggle */}
                <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-3">
                  <div className="pr-3">
                    <div className="text-xs font-semibold text-slate-900">
                      Enable Table-Based Ordering
                    </div>
                    <div className="text-[11px] text-slate-500">
                      When ON, cashiers select items first, choose an active restaurant table, print KOT, and generate the final bill after food service.
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(formData.enableTableBasedOrdering)}
                    onClick={() => handleChange('enableTableBasedOrdering', !formData.enableTableBasedOrdering)}
                    className={`cursor-pointer relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      formData.enableTableBasedOrdering ? 'bg-orange-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        formData.enableTableBasedOrdering ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: TAX SETTINGS */}
          {activeSection === 'tax' && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs space-y-4">
              <div className="border-b border-slate-200 pb-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Taxation &amp; GST Policy
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure whether GST is collected, set the applicable tax percentage, and choose inclusive vs. exclusive pricing.
                </p>
              </div>

              {/* GST Enable Toggle */}
              <div className="flex items-center justify-between gap-4 rounded-md border border-slate-200 bg-slate-50 p-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Enable GST on Counter Orders
                  </div>
                  <div className="text-[11px] text-slate-500">
                    When disabled, no tax line item is computed or charged to customers.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleChange('gstEnabled', !formData.gstEnabled)}
                  className={`cursor-pointer relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    formData.gstEnabled ? 'bg-orange-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      formData.gstEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {formData.gstEnabled && (
                <div className="space-y-4 pt-1">
                  {/* GST Rate Input */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      GST Rate Percentage (%) *
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={formData.gstRate}
                        onChange={(e) => handleChange('gstRate', e.target.value)}
                        className="w-24 h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                      />
                      <span className="text-xs text-slate-500 font-medium">%</span>
                      <div className="flex items-center gap-1 ml-2">
                        {[0, 5, 12, 18].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleChange('gstRate', preset)}
                            className={`cursor-pointer rounded px-2 py-1 text-xs font-medium transition-colors ${
                              Number(formData.gstRate) === preset
                                ? 'bg-slate-900 text-white'
                                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {preset}%
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Pricing Type: Exclusive vs Inclusive */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5 uppercase tracking-wide">
                      Pricing Structure
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div
                        onClick={() => handleChange('taxPricingType', 'exclusive')}
                        className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                          formData.taxPricingType === 'exclusive'
                            ? 'border-orange-500 bg-orange-50/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-900">
                            Tax Exclusive
                          </span>
                          <span className={`h-3.5 w-3.5 rounded-full border flex items-center justify-center ${
                            formData.taxPricingType === 'exclusive' ? 'border-orange-500 bg-orange-500' : 'border-slate-300'
                          }`}>
                            {formData.taxPricingType === 'exclusive' && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Menu price is base amount. GST is added at checkout (Subtotal + GST = Total).
                        </p>
                      </div>

                      <div
                        onClick={() => handleChange('taxPricingType', 'inclusive')}
                        className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                          formData.taxPricingType === 'inclusive'
                            ? 'border-orange-500 bg-orange-50/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-900">
                            Tax Inclusive
                          </span>
                          <span className={`h-3.5 w-3.5 rounded-full border flex items-center justify-center ${
                            formData.taxPricingType === 'inclusive' ? 'border-orange-500 bg-orange-500' : 'border-slate-300'
                          }`}>
                            {formData.taxPricingType === 'inclusive' && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Menu price already includes GST. GST amount is reverse-calculated and itemized.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Real-time Tax Impact Simulator */}
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">
                        Live Tax Impact Simulator
                      </span>
                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <span>Test Bill: ₹</span>
                        <input
                          type="number"
                          value={simulatedSubtotal}
                          onChange={(e) => setSimulatedSubtotal(Math.max(1, Number(e.target.value)))}
                          className="w-16 h-6 rounded border border-slate-300 bg-white px-1.5 text-xs font-mono font-medium text-slate-800"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded border border-slate-200 bg-white p-2.5 text-center">
                      <div>
                        <div className="text-[10px] font-semibold text-slate-500 uppercase">Taxable Subtotal</div>
                        <div className="text-xs font-bold font-mono text-slate-900 mt-0.5">₹{simSubtotal}</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold text-orange-600 uppercase">GST ({rate}%)</div>
                        <div className="text-xs font-bold font-mono text-orange-600 mt-0.5">₹{simTax}</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold text-emerald-600 uppercase">Total Payable</div>
                        <div className="text-xs font-bold font-mono text-emerald-700 mt-0.5">₹{simTotal}</div>
                      </div>
                    </div>

                    <p className="text-[10px] text-slate-500">
                      * Tax rates and billing details are snapshot-preserved on each bill upon creation. Historical receipts retain original values.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: PRINTING & RECEIPTS */}
          {activeSection === 'printing' && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs space-y-4">
              <div className="border-b border-slate-200 pb-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Thermal Printer &amp; Receipt Formatting
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure thermal roll paper width and select which business metadata prints on customer bills.
                </p>
              </div>

              {/* Paper Size Option */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5 uppercase tracking-wide">
                  Receipt Paper Width
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: '88mm', label: '88 mm (Wide Roll)', desc: 'Continuous 88mm POS thermal printers' },
                    { id: '80mm', label: '80 mm (Standard)', desc: 'Standard desktop POS printers' },
                    { id: '58mm', label: '58 mm (Compact)', desc: 'Pocket & mobile thermal printers' },
                  ].map((p) => {
                    const isSelected = formData.paperSize === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleChange('paperSize', p.id)}
                        className={`cursor-pointer rounded-lg border p-3 text-left transition-colors ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-900">{p.label}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">{p.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Business Details Visibility Toggles */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5 uppercase tracking-wide">
                  Receipt Fields to Print
                </label>
                <div className="space-y-1 rounded-md border border-slate-200 bg-slate-50 p-3">
                  {[
                    { id: 'showGstin', label: 'Print GSTIN Tax ID', desc: 'Required on formal tax invoices' },
                    { id: 'showAddress', label: 'Print Outlet Physical Address', desc: 'Displays full store location' },
                    { id: 'showPhone', label: 'Print Contact Phone Number', desc: 'Customer support hotline' },
                    { id: 'showTokenOnReceipt', label: 'Print Large Pickup Token', desc: 'Highlights order token for counter calling' },
                    { id: 'showFooterNote', label: 'Print Thank You Footer Note', desc: 'Appears at bottom of receipt' },
                  ].map((field) => (
                    <label
                      key={field.id}
                      className="flex items-center justify-between gap-3 cursor-pointer py-1.5 border-b border-slate-200/60 last:border-b-0"
                    >
                      <div>
                        <div className="text-xs font-medium text-slate-800">{field.label}</div>
                        <div className="text-[10px] text-slate-500">{field.desc}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(formData[field.id])}
                        onChange={(e) => handleChange(field.id, e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-orange-500 accent-orange-500 focus:ring-0"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <strong>Kitchen Order Tickets (KOT):</strong> Food items and kitchen prep notes continue to print via the dedicated KOT slip format for kitchen staff.
              </div>
            </div>
          )}
        </div>

        {/* Right Preview (5 Cols) - Interactive Live Thermal Receipt Preview */}
        <div className="lg:col-span-5 xl:col-span-4">
          <div className="sticky top-16 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Live Receipt Preview
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-mono font-medium text-slate-600 border border-slate-200">
                {formData.paperSize} Width
              </span>
            </div>

            {/* Thermal Slip Simulation */}
            <div className={`mx-auto rounded border border-slate-300 bg-white p-3.5 shadow-xs font-mono text-[11px] leading-relaxed text-slate-900 transition-all ${
              formData.paperSize === '58mm'
                ? 'max-w-[240px]'
                : formData.paperSize === '88mm'
                ? 'max-w-[350px]'
                : 'max-w-[320px]'
            }`}>
              {/* Receipt Header */}
              <div className="text-center border-b border-dashed border-slate-400 pb-2.5">
                <div className="text-xs font-bold tracking-wider uppercase">
                  {formData.businessName || 'NEXPOS'}
                </div>
                {formData.showAddress && (
                  <div className="text-[9px] text-slate-600 mt-0.5 leading-tight">
                    {formData.address || 'Food Street, Bengaluru'}
                  </div>
                )}
                {formData.showPhone && (
                  <div className="text-[9px] text-slate-600 mt-0.5">
                    Phone: {formData.phone}
                  </div>
                )}
                {formData.showGstin && formData.gstin && (
                  <div className="text-[9px] font-medium text-slate-700 mt-0.5">
                    GSTIN: {formData.gstin}
                  </div>
                )}
              </div>

              {/* Order Meta */}
              <div className="py-2 border-b border-dashed border-slate-400 text-[10px]">
                <div className="flex justify-between">
                  <span>Order: LBN-1042</span>
                  <span>Dine in (T-3)</span>
                </div>
                <div className="flex justify-between text-slate-500 text-[9px] mt-0.5">
                  <span>23 Nov 2026, 11:30 AM</span>
                  <span>UPI Payment</span>
                </div>
                {formData.showTokenOnReceipt && (
                  <div className="mt-1 text-center bg-slate-100 py-0.5 font-bold text-xs border border-slate-200">
                    TOKEN #42
                  </div>
                )}
              </div>

              {/* Sample Items Table */}
              <div className="py-2 border-b border-dashed border-slate-400 text-[10px]">
                <div className="flex justify-between font-semibold border-b border-slate-200 pb-1 mb-1 text-[9px]">
                  <span>Item</span>
                  <span className="text-right">Qty × Price = Total</span>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="truncate pr-1">Belgian Choc Waffle</span>
                    <span className="shrink-0 font-medium">1 × ₹180 = ₹180</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="truncate pr-1">Iced Caramel Macchiato</span>
                    <span className="shrink-0 font-medium">2 × ₹160 = ₹320</span>
                  </div>
                </div>
              </div>

              {/* Financial Totals */}
              <div className="py-2 border-b border-dashed border-slate-400 text-[10px] space-y-0.5">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>₹500.00</span>
                </div>
                {formData.gstEnabled ? (
                  <div className="flex justify-between">
                    <span>GST ({formData.gstRate}% {formData.taxPricingType}):</span>
                    <span>₹{formData.taxPricingType === 'inclusive' ? '23.81 (inc)' : '25.00'}</span>
                  </div>
                ) : (
                  <div className="flex justify-between text-slate-500">
                    <span>GST:</span>
                    <span>Nil (Exempt)</span>
                  </div>
                )}
                <div className="flex justify-between text-xs font-bold pt-1 border-t border-slate-200">
                  <span>NET TOTAL:</span>
                  <span>₹{formData.gstEnabled && formData.taxPricingType === 'exclusive' ? '525.00' : '500.00'}</span>
                </div>
              </div>

              {/* Footer Note */}
              {formData.showFooterNote && (
                <div className="pt-2 text-center text-[9px] text-slate-500 italic leading-tight">
                  {formData.receiptFooter || 'Thank you for your visit!'}
                </div>
              )}

              {/* Cut Edge Representation */}
              <div className="mt-2.5 text-center text-[8px] text-slate-400 tracking-widest">
                - - - - - - CUT HERE - - - - - -
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
