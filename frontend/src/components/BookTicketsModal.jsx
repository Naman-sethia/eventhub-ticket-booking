import { useEffect, useState } from 'react';
import { eventsApi, getApiErrorMessage } from '../api/client';
import { formatCurrency, formatDateTime } from '../utils/format';

export default function BookTicketsModal({ event, onClose, onBooked }) {
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (event) {
      setTickets(1);
      setError('');
    }
  }, [event]);

  if (!event) return null;

  const maxSeats = Math.max(1, event.seats_available);
  const totalPrice = event.ticket_price * tickets;

  const handleQuantityChange = (nextVal) => {
    const num = Number(nextVal);
    if (!Number.isFinite(num)) return;
    const clamped = Math.max(1, Math.min(maxSeats, Math.trunc(num)));
    setTickets(clamped);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!Number.isInteger(tickets) || tickets < 1 || tickets > event.seats_available) {
      setError(`Please select between 1 and ${event.seats_available} tickets.`);
      return;
    }

    setSubmitting(true);
    try {
      const booking = await eventsApi.book(event.id, tickets);
      onBooked?.(booking, event);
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
      aria-labelledby="book-modal-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              {event.event_code}
            </span>
            <h2 id="book-modal-title" className="text-lg font-semibold text-slate-900">
              Book Tickets
            </h2>
          </div>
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

        <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="font-semibold text-slate-900">{event.name}</h3>
            <p className="mt-1 text-sm text-slate-600">{event.venue}</p>
            <p className="mt-1 text-xs text-slate-500">{formatDateTime(event.date_time)}</p>
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 text-sm">
              <span className="text-slate-600">Price per ticket</span>
              <span className="font-semibold text-slate-900">{formatCurrency(event.ticket_price)}</span>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="ticket-count" className="text-sm font-medium text-slate-700">
                Number of Tickets
              </label>
              <span className="text-xs font-medium text-slate-500">
                {event.seats_available} seats left
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleQuantityChange(tickets - 1)}
                disabled={tickets <= 1}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-lg font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Decrease tickets"
              >
                -
              </button>
              <input
                id="ticket-count"
                type="number"
                min={1}
                max={maxSeats}
                step={1}
                value={tickets}
                onChange={(e) => handleQuantityChange(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 text-center text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="button"
                onClick={() => handleQuantityChange(tickets + 1)}
                disabled={tickets >= maxSeats}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-lg font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Increase tickets"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3">
            <span className="text-sm font-medium text-indigo-900">Total Price</span>
            <span className="text-xl font-bold text-indigo-700">{formatCurrency(totalPrice)}</span>
          </div>

          <div className="flex gap-3">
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
              {submitting ? 'Confirming...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
