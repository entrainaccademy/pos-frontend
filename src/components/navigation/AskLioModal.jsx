import React, { useState, useEffect, useRef } from 'react';

export default function AskLioModal({ isOpen, onClose, stats = {}, products = [] }) {
  const [messages, setMessages] = useState([
    {
      id: 'msg_welcome',
      role: 'assistant',
      text: "Hello! I'm Lio, your POS intelligence assistant. Ask me anything about today's sales trends, top-selling items, inventory restocks, or margin recommendations.",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputQuery, setInputQuery] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  if (!isOpen) return null;

  const PROMPT_SUGGESTIONS = [
    'Analyze today sales and peak hour performance',
    'Which items have low stock and need urgent refill?',
    'What are our best-selling categories this week?',
    'Give me a summary of total monthly income',
  ];

  const handleSend = (textToSend) => {
    const query = (textToSend || inputQuery).trim();
    if (!query) return;

    const userMsg = {
      id: 'msg_' + Date.now(),
      role: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery('');
    setIsThinking(true);

    setTimeout(() => {
      let reply = '';
      const q = query.toLowerCase();

      const todayTotal = stats?.todaySales?.total || 0;
      const todayCount = stats?.todaySales?.ordersCount || 0;
      const weeklyTotal = stats?.thisWeekSales?.total || 0;
      const monthlyTotal = stats?.monthlyIncome?.total || 0;
      const refillCount = stats?.stockNeedRefill?.total || 0;

      if (q.includes('today') || q.includes('sales')) {
        reply = `Today's gross sales stand at ₹${todayTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })} across ${todayCount} completed customer transactions. Average order value is ₹${todayCount > 0 ? (todayTotal / todayCount).toFixed(2) : '0.00'}.`;
      } else if (q.includes('stock') || q.includes('refill') || q.includes('inventory')) {
        reply = refillCount > 0
          ? `You currently have ${refillCount} items that have reached or dropped below their minimum safety stock threshold. Head to Inventory > Purchase Orders to generate a replenishment order.`
          : 'Great news! All registered catalog items are currently above their minimum safety stock thresholds.';
      } else if (q.includes('category') || q.includes('best') || q.includes('top')) {
        reply = `Your top-performing categories this period are generating strong customer repeat orders. Best margins are seen in beverage and specialty combos. Check the Reports section for deep margins.`;
      } else if (q.includes('month') || q.includes('income')) {
        reply = `Monthly accumulated revenue is ₹${monthlyTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}. This represents healthy pacing against your branch target.`;
      } else {
        reply = `Based on your live store transactions, today's sales are ₹${todayTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}, this week's sales are ₹${weeklyTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}, and ${refillCount} items need attention in inventory.`;
      }

      const botMsg = {
        id: 'msg_bot_' + Date.now(),
        role: 'assistant',
        text: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, botMsg]);
      setIsThinking(false);
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-xl bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col h-[560px] max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-linear-to-r from-orange-50 via-white to-purple-50">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-full bg-linear-to-r from-orange-500 via-rose-500 to-purple-600 flex items-center justify-center text-white shadow-xs">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2L14.4 7.2L20 8.4L16 12.3L17 18L12 15.2L7 18L8 12.3L4 8.4L9.6 7.2L12 2Z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">Ask Lio</h2>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700">
                  AI Copilot
                </span>
              </div>
              <p className="text-[11px] text-slate-500">Real-time sales, inventory, and margin intelligence</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title="Close (Esc)"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/50">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                  m.role === 'user'
                    ? 'bg-slate-900 text-white rounded-br-xs'
                    : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-xs'
                }`}
              >
                {m.text}
              </div>
              <span className="text-[10px] text-slate-400 mt-1 px-1">{m.timestamp}</span>
            </div>
          ))}

          {isThinking && (
            <div className="flex items-center gap-1.5 p-2 bg-white rounded-lg border border-slate-200 w-24">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-500 animate-bounce" />
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-bounce [animation-delay:0.2s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-purple-500 animate-bounce [animation-delay:0.4s]" />
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Prompt Suggestions */}
        <div className="p-2.5 bg-white border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {PROMPT_SUGGESTIONS.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSend(prompt)}
              className="text-[11px] whitespace-nowrap px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 border border-transparent transition-all cursor-pointer font-medium"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
        >
          <input
            type="text"
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            placeholder="Ask Lio anything about your store..."
            className="flex-1 text-xs px-3.5 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
            autoFocus
          />
          <button
            type="submit"
            disabled={!inputQuery.trim() || isThinking}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
