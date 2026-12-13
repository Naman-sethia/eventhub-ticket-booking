import { useCallback, useEffect, useState } from 'react';
import { eventsApi, getApiErrorMessage } from '../api/client';
import EventFormModal from '../components/EventFormModal';
import { formatCurrency, formatDateTime } from '../utils/format';

export default function AdminDashboardPage({ onNotify, onEventsChanged }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});
  const [busyEventId, setBusyEventId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await eventsApi.listUpcoming();
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load events.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setModalOpen(true);
  };

  const openEditModal = (event) => {
    setEditingEvent(event);
    setModalOpen(true);
  };

  const handleSaved = (savedEvent, wasEditing) => {
    onNotify?.(
      'success',
      wasEditing ? `Updated "${savedEvent.name}".` : `Created "${savedEvent.name}".`
    );
    loadEvents();
    onEventsChanged?.();
  };

  const handleAddSeats = async (event) => {
    const rawVal = seatInputs[event.id] ?? '25';
    const seats = Number(rawVal);
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Please enter a positive whole number of seats to add.');
      return;
    }

    setBusyEventId(event.id);
    setError('');
    try {
      await eventsApi.addSeats(event.id, seats);
      setSeatInputs((prev) => ({ ...prev, [event.id]: '' }));
      onNotify?.('success', `Added ${seats} seats to "${event.name}".`);
      await loadEvents();
      onEventsChanged?.();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyEventId(null);
    }
  };

  const handleDelete = async (event) => {
    setBusyEventId(event.id);
    setError('');
    try {
      await eventsApi.remove(event.id);
      setConfirmDeleteId(null);
      onNotify?.('success', `Deleted "${event.name}".`);
      await loadEvents();
      onEventsChanged?.();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyEventId(null);
    }
  };

  const totalSeats = events.reduce((sum, ev) => sum + (ev.seats_available || 0), 0);

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, delete events, and manage seat inventory.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Create Event
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Upcoming Events
          </span>
          <p className="mt-1 text-2xl font-bold text-slate-900">{events.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Available Seats
          </span>
          <p className="mt-1 text-2xl font-bold text-indigo-600">{totalSeats}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Categories Active
          </span>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {new Set(events.map((e) => e.category)).size}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <h3 className="text-base font-semibold text-slate-900">No upcoming events</h3>
          <p className="mt-1 text-sm text-slate-500">Create your first event to start selling tickets.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Event</th>
                <th className="px-4 py-3.5">Schedule &amp; Venue</th>
                <th className="px-4 py-3.5">Price</th>
                <th className="px-4 py-3.5">Seats</th>
                <th className="px-4 py-3.5">Quick Add Seats</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((event) => {
                const isBusy = busyEventId === event.id;
                const isConfirmingDelete = confirmDeleteId === event.id;

                return (
                  <tr key={event.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-4">
                      <div className="font-mono text-xs text-slate-500">{event.event_code}</div>
                      <div className="font-semibold text-slate-900">{event.name}</div>
                      <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {event.category}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      <div className="font-medium text-slate-800">{event.venue}</div>
                      <div className="text-xs text-slate-500">{formatDateTime(event.date_time)}</div>
                    </td>
                    <td className="px-4 py-4 font-semibold text-slate-900">
                      {formatCurrency(event.ticket_price)}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`font-semibold ${
                          event.seats_available > 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {event.seats_available}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={seatInputs[event.id] ?? '25'}
                          onChange={(e) =>
                            setSeatInputs((prev) => ({ ...prev, [event.id]: e.target.value }))
                          }
                          className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
                          aria-label={`Seats to add for ${event.name}`}
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAddSeats(event)}
                          className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          + Add
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openEditModal(event)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        {isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(event)}
                              className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-600"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(event.id)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <EventFormModal
        isOpen={modalOpen}
        eventToEdit={editingEvent}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />
    </section>
  );
}
