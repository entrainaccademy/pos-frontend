import React, { useState, useMemo } from 'react';

export default function HelpCenterPage({ onNavigate }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [expandedFaq, setExpandedFaq] = useState(null);

  const GUIDES = [
    {
      id: 'guide_1',
      category: 'getting_started',
      categoryLabel: 'Getting Started',
      title: 'Setting up your first POS register & printer',
      description: 'Step-by-step walkthrough for connecting 80mm thermal receipt printers, cash drawers, and barcode scanners.',
      readTime: '3 min read',
    },
    {
      id: 'guide_2',
      category: 'getting_started',
      categoryLabel: 'Getting Started',
      title: 'Configuring GST & Sales Tax rates',
      description: 'How to create 5%, 12%, and 18% tax categories and associate them with your food and beverage catalog.',
      readTime: '4 min read',
    },
    {
      id: 'guide_3',
      category: 'pos_billing',
      categoryLabel: 'POS & Billing',
      title: 'Splitting bills and managing park/hold orders',
      description: 'Learn how to split customer tickets between cash, card, and UPI, and manage open tables during peak rush.',
      readTime: '5 min read',
    },
    {
      id: 'guide_4',
      category: 'pos_billing',
      categoryLabel: 'POS & Billing',
      title: 'Applying custom order discounts and promotional vouchers',
      description: 'Configuring percentage vs flat discounts, manager PIN override rules, and complimentary item punches.',
      readTime: '3 min read',
    },
    {
      id: 'guide_5',
      category: 'inventory',
      categoryLabel: 'Inventory Management',
      title: 'Setting up safety stock levels and auto-refill alerts',
      description: 'Prevent stockouts by defining minimum safety thresholds and automatic reorder alerts on your dashboard.',
      readTime: '4 min read',
    },
    {
      id: 'guide_6',
      category: 'purchases',
      categoryLabel: 'Purchases & Orders',
      title: 'Creating and receiving Purchase Orders (PO)',
      description: 'How to issue purchase orders to dairy, flour, and packaging suppliers, and receive partial or complete goods.',
      readTime: '5 min read',
    },
    {
      id: 'guide_7',
      category: 'reports',
      categoryLabel: 'Reports & Analytics',
      title: 'Understanding end-of-day register shifts and reconciliation',
      description: 'Closing out cashier registers, cash-in-drawer variances, and downloading official tax summaries.',
      readTime: '4 min read',
    },
  ];

  const FAQS = [
    {
      q: 'How do I add a new menu item or upload my entire menu at once?',
      a: 'You can add items individually by navigating to Items > "+ Add Item", or use our Menu Import (AI) feature to paste your printed menu or text and automatically parse prices and categories in seconds.',
    },
    {
      q: 'Can multiple cashiers operate on different terminals simultaneously?',
      a: 'Yes. NexPOS supports unlimited concurrent registers and cashiers on the Professional and Enterprise plans with real-time inventory and order synchronization.',
    },
    {
      q: 'What happens if our counter internet connection drops?',
      a: 'NexPOS features local offline caching. Your cashier register can continue punching orders and printing receipts without interruption. Once connectivity is restored, orders sync automatically to the cloud.',
    },
    {
      q: 'How do I configure ESC/POS thermal printers on USB or LAN?',
      a: 'Go to Settings > Business Preferences and verify Auto-Print Receipts is toggled. Modern web browsers print cleanly via the system print dialog or direct WebSerial/WebUSB printer bridges.',
    },
    {
      q: 'How do I issue a partial refund or return on an old order?',
      a: 'Navigate to Orders, search by the customer token or bill number, click View Details, and select "Refund / Return Item". Manager PIN verification may be required depending on your settings.',
    },
  ];

  const filteredGuides = useMemo(() => {
    return GUIDES.filter((g) => {
      const matchCat = activeCategory === 'all' || g.category === activeCategory;
      const matchSearch =
        !searchQuery.trim() ||
        g.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [activeCategory, searchQuery]);

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12 animate-in fade-in duration-150">
      {/* Search Header Banner */}
      <div className="rounded-2xl bg-linear-to-r from-orange-500 via-orange-600 to-amber-600 p-8 text-white text-center space-y-4 shadow-sm">
        <h1 className="text-2xl font-black tracking-tight">How can we assist you today?</h1>
        <p className="text-xs text-orange-100 max-w-lg mx-auto">
          Explore documentation, step-by-step guides, troubleshooting tutorials, and POS hardware best practices.
        </p>

        <div className="max-w-xl mx-auto relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search guides, setup tutorials, FAQs..."
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-white text-slate-800 text-xs placeholder:text-slate-400 focus:outline-none shadow-md"
          />
          <svg
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none justify-start sm:justify-center">
        {[
          { id: 'all', label: 'All Guides' },
          { id: 'getting_started', label: 'Getting Started' },
          { id: 'pos_billing', label: 'POS & Billing' },
          { id: 'inventory', label: 'Inventory' },
          { id: 'purchases', label: 'Purchases' },
          { id: 'reports', label: 'Reports' },
        ].map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCategory(cat.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              activeCategory === cat.id
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Guides Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Knowledge Base Articles</h2>
          <span className="text-xs text-slate-500">{filteredGuides.length} articles found</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGuides.map((guide) => (
            <div
              key={guide.id}
              className="bg-white rounded-xl border border-slate-200 p-5 hover:border-orange-300 hover:shadow-xs transition-all space-y-2 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-100 text-orange-800 uppercase tracking-wide">
                    {guide.categoryLabel}
                  </span>
                  <span className="text-[11px] text-slate-400">{guide.readTime}</span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">{guide.title}</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{guide.description}</p>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <span className="text-xs font-semibold text-orange-600 hover:text-orange-700 cursor-pointer flex items-center gap-1">
                  <span>Read Article</span>
                  <span>→</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* FAQ Accordion Section */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 shadow-2xs">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Frequently Asked Questions</h2>
          <p className="text-xs text-slate-500">Quick answers to common questions about cashier setup and billing</p>
        </div>

        <div className="divide-y divide-slate-100">
          {FAQS.map((faq, index) => {
            const isExpanded = expandedFaq === index;
            return (
              <div key={index} className="py-3">
                <button
                  type="button"
                  onClick={() => setExpandedFaq(isExpanded ? null : index)}
                  className="w-full flex items-center justify-between text-left text-xs font-bold text-slate-800 hover:text-orange-600 transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <span className="text-base text-slate-400 font-normal">{isExpanded ? '−' : '+'}</span>
                </button>
                {isExpanded && (
                  <p className="text-xs text-slate-600 mt-2 pl-1 leading-relaxed animate-in fade-in duration-100">
                    {faq.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Need More Assistance Banner -> Link to Support */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Still need help or encountering a hardware issue?</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Our technical support specialists are available 24/7 to resolve printer, network, or billing queries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (onNavigate) onNavigate('support', null, '/support');
          }}
          className="px-5 py-2 text-xs font-semibold rounded-md bg-orange-600 text-white hover:bg-orange-700 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
        >
          Contact Support →
        </button>
      </div>
    </div>
  );
}
