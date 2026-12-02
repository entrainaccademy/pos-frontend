import React, { useState, useEffect, useRef } from 'react';
import { fetchSupportTickets, createSupportTicket } from '../../services/api';

export default function SupportPage({ token, user }) {
  const [tickets, setTickets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Form State
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('POS Counter & Register');
  const [priority, setPriority] = useState('Medium');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [attachmentName, setAttachmentName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef(null);

  const loadTickets = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchSupportTickets(token);
      setTickets(data || []);
    } catch (err) {
      console.error('Failed to load tickets:', err);
      setError(err.message || 'Unable to load tickets.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [token]);

  const handleAttachmentChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setError('Attachment file size must be under 2 MB.');
      return;
    }

    setAttachmentName(file.name);
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      setAttachment(loadEvent.target?.result);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAttachment = () => {
    setAttachment(null);
    setAttachmentName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmitTicket = async (e) => {
    e.preventDefault();
    if (!subject.trim()) {
      setError('Please provide a subject line for your ticket.');
      return;
    }
    if (!description.trim()) {
      setError('Please provide ticket details and description.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const payload = {
        subject: subject.trim(),
        category,
        priority,
        description: description.trim(),
        attachment: attachment || null,
      };

      const res = await createSupportTicket(payload, token);
      setSuccessMsg('Your support ticket has been submitted. Our technical team is reviewing it.');
      setSubject('');
      setDescription('');
      handleRemoveAttachment();
      await loadTickets();
    } catch (err) {
      setError(err.message || 'Failed to submit ticket.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Top Banner / Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Technical Support &amp; Help Desk</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Submit support tickets for register configuration, hardware, inventory, or billing assistance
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

      {/* SECTION 1: CREATE SUPPORT TICKET FORM */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-orange-500" />
            <h2 className="text-sm font-bold text-slate-900">Create New Support Request</h2>
          </div>
          <span className="text-xs text-slate-500">Average response time: &lt; 2 hours</span>
        </div>

        <form onSubmit={handleSubmitTicket} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of the issue (e.g., thermal printer paper cut)"
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
              >
                <option value="POS Counter & Register">POS Counter &amp; Register</option>
                <option value="Hardware/Printer">Hardware &amp; Thermal Printer</option>
                <option value="Inventory & Recipes">Inventory &amp; Recipes</option>
                <option value="Purchases & Orders">Purchases &amp; Orders</option>
                <option value="Billing & Subscription">Billing &amp; Subscription</option>
                <option value="Feature Request">Feature Request</option>
                <option value="Other">Other Inquiry</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority Level</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
              >
                <option value="Low">Low - General inquiry / enhancement</option>
                <option value="Medium">Medium - Normal operational question</option>
                <option value="High">High - Impaired functionality</option>
                <option value="Urgent">Urgent - Counter register halted / critical</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Attachment (Screenshot / Log)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/png, image/jpeg, .pdf, .txt, .log"
                  onChange={handleAttachmentChange}
                  className="hidden"
                  id="ticket-file-input"
                />
                <label
                  htmlFor="ticket-file-input"
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Choose File
                </label>
                {attachmentName ? (
                  <div className="flex items-center gap-1.5 text-xs text-slate-600 truncate">
                    <span className="truncate max-w-[140px]">{attachmentName}</span>
                    <button
                      type="button"
                      onClick={handleRemoveAttachment}
                      className="text-rose-600 font-bold hover:text-rose-700 cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400">Max size: 2 MB</span>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Detailed Description</label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what occurred, steps to reproduce, or any error messages shown on screen..."
              className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
              required
            />
          </div>

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-orange-600 rounded-md hover:bg-orange-700 transition-colors shadow-2xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSubmitting ? 'Submitting Ticket...' : 'Submit Support Ticket'}
            </button>
          </div>
        </form>
      </div>

      {/* SECTION 2: PREVIOUS TICKETS LIST */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Your Support Requests</h2>
            <p className="text-xs text-slate-500">Track resolution progress on previously submitted tickets</p>
          </div>
          <button
            type="button"
            onClick={loadTickets}
            className="text-xs font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
          >
            Refresh List
          </button>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading tickets...</div>
        ) : tickets.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No support requests submitted yet. Use the form above to reach our support team.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {tickets.map((t) => (
              <div key={t.ticketId} className="p-6 hover:bg-slate-50/60 transition-colors space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs text-slate-900">{t.ticketId}</span>
                    <span className="text-xs font-bold text-slate-800">{t.subject}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        t.priority === 'Urgent'
                          ? 'bg-rose-100 text-rose-800'
                          : t.priority === 'High'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {t.priority}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        t.status === 'Resolved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : t.status === 'In Progress'
                          ? 'bg-sky-100 text-sky-800'
                          : 'bg-orange-100 text-orange-800'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-600">{t.description}</p>

                {t.response && (
                  <div className="mt-2 p-3 rounded-lg bg-emerald-50/80 border border-emerald-100 text-xs text-emerald-900">
                    <span className="font-bold">Support Agent Response: </span>
                    <span>{t.response}</span>
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                  <span>Category: {t.category}</span>
                  <span>{new Date(t.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
