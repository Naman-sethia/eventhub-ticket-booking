import { useEffect, useState } from 'react';
import { eventsApi, getApiErrorMessage } from '../api/client';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../utils/format';

const CATEGORY_OPTIONS = ['Music', 'Conference', 'Sports', 'Arts', 'Theater', 'Comedy', 'Other'];

const EMPTY_FORM = {
  event_code: '',
  name: '',
  venue: '',
  category: 'Music',
  date_time: '',
  ticket_price: '',
  seats_available: '',
};

export default function EventFormModal({ isOpen, eventToEdit, onClose, onSaved }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isEditing = Boolean(eventToEdit);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (eventToEdit) {
      setForm({
        event_code: eventToEdit.event_code || '',
        name: eventToEdit.name || '',
        venue: eventToEdit.venue || '',
        category: eventToEdit.category || 'Music',
        date_time: toDateTimeLocalValue(eventToEdit.date_time),
        ticket_price: String(eventToEdit.ticket_price ?? ''),
        seats_available: String(eventToEdit.seats_available ?? ''),
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [isOpen, eventToEdit]);

  if (!isOpen) return null;

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const isoDate = fromDateTimeLocalValue(form.date_time);
    const price = Number(form.ticket_price);
    const seats = Number(form.seats_available);

    if (!form.event_code.trim() || !form.name.trim() || !form.venue.trim() || !isoDate) {
      setError('Please complete all required event fields.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setError('Ticket price must be a non-negative number.');
      return;
    }
    if (!Number.isInteger(seats) || seats < 0) {
      setError('Available seats must be a non-negative whole number.');
      return;
    }

    const payload = {
      event_code: form.event_code.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      date_time: isoDate,
      ticket_price: price,
      seats_available: seats,
    };

    setSubmitting(true);
    try {
      const saved = isEditing
        ? await eventsApi.update(eventToEdit.id, payload)
        : await eventsApi.create(payload);
      onSaved?.(saved, isEditing);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-form-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 id="event-form-title" className="text-lg font-semibold text-slate-900">
            {isEditing ? 'Edit Event' : 'Create New Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ev-code" className="mb-1 block text-sm font-medium text-slate-700">
                Event Code
              </label>
              <input
                id="ev-code"
                type="text"
                value={form.event_code}
                onChange={(e) => updateField('event_code', e.target.value)}
                placeholder="EVT-2026-005"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            <div>
              <label htmlFor="ev-category" className="mb-1 block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                id="ev-category"
                value={form.category}
                onChange={(e) => updateField('category', e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ev-name" className="mb-1 block text-sm font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="ev-name"
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Indie Rock Night"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div>
            <label htmlFor="ev-venue" className="mb-1 block text-sm font-medium text-slate-700">
              Venue
            </label>
            <input
              id="ev-venue"
              type="text"
              value={form.venue}
              onChange={(e) => updateField('venue', e.target.value)}
              placeholder="Downtown Hall"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label htmlFor="ev-price" className="mb-1 block text-sm font-medium text-slate-700">
                Price (USD)
              </label>
              <input
                id="ev-price"
                type="number"
                min={0}
                step="0.01"
                value={form.ticket_price}
                onChange={(e) => updateField('ticket_price', e.target.value)}
                placeholder="45.00"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="ev-seats" className="mb-1 block text-sm font-medium text-slate-700">
                Seats Available
              </label>
              <input
                id="ev-seats"
                type="number"
                min={0}
                step={1}
                value={form.seats_available}
                onChange={(e) => updateField('seats_available', e.target.value)}
                placeholder="150"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="ev-date" className="mb-1 block text-sm font-medium text-slate-700">
                Date &amp; Time
              </label>
              <input
                id="ev-date"
                type="datetime-local"
                value={form.date_time}
                onChange={(e) => updateField('date_time', e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
