import React from 'react';

/**
 * AiInsightsComingSoon
 * Clean placeholder page communicating that AI Insights is under active development.
 * Intentionally avoids placeholder recommendations or synthetic analytics.
 */
export default function AiInsightsComingSoon({ onBackToDashboard }) {
  return (
    <div className="flex flex-1 items-center justify-center py-8 px-4">
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-8 sm:p-10 text-center shadow-2xs space-y-5">
        {/* Status Badge */}
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-5 py-1.5 text-base sm:text-lg font-extrabold uppercase tracking-wider text-orange-700">
            Coming Soon
          </span>
        </div>

        {/* Title & Message */}
        <div className="space-y-3">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            AI Insights
          </h1>
          <p className="text-sm font-medium text-slate-600 leading-relaxed">
            We&apos;re working on AI-powered insights to help you understand your restaurant performance better.
          </p>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
            This feature is currently under development and is not yet ready. We&apos;re working to complete it and make it available soon.
          </p>
        </div>

        {/* Primary Action */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-orange-600 active:bg-orange-700 transition-colors"
          >
            <span>&larr;</span>
            <span>Back to Dashboard</span>
          </button>
        </div>
      </div>
    </div>
  );
}
