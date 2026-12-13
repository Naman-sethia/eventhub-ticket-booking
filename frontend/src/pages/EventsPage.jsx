import { useCallback, useEffect, useState } from 'react';
import { eventsApi, getApiErrorMessage } from '../api/client';
import BookTicketsModal from '../components/BookTicketsModal';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDateTime, isEventPast } from '../utils/format';

const CATEGORY_OPTIONS = ['Music', 'Conference', 'Sports', 'Arts', 'Theater', 'Comedy', 'Other'];

const INITIAL_FILTERS = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const CATEGORY_COLORS = {
  Music: 'bg-purple-100 text-purple-800',
  Conference: 'bg-sky-100 text-sky-800',
  Sports: 'bg-emerald-100 text-emerald-800',
  Arts: 'bg-amber-100 text-amber-800',
  Theater: 'bg-pink-100 text-pink-800',
  Comedy: 'bg-orange-100 text-orange-800',
};

export default function EventsPage({ onRequireAuth, onNotify, refreshKey }) {
  const { isAuthenticated } = useAuth();
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const loadEvents = useCallback(async (activeFilters) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (activeFilters.name.trim()) params.name = activeFilters.name.trim();
      if (activeFilters.venue.trim()) params.venue = activeFilters.venue.trim();
      if (activeFilters.category) params.category = activeFilters.category;
      if (activeFilters.startDate) params.startDate = `${activeFilters.startDate}T00:00:00.000Z`;
      if (activeFilters.endDate) params.endDate = `${activeFilters.endDate}T23:59:59.999Z`;
      if (activeFilters.minPrice !== '') params.minPrice = activeFilters.minPrice;
      if (activeFilters.maxPrice !== '') params.maxPrice = activeFilters.maxPrice;

      const hasFilters = Object.keys(params).length > 0;
      const data = hasFilters ? await eventsApi.search(params) : await eventsApi.listUpcoming();
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load upcoming events.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadEvents(filters);
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    loadEvents(INITIAL_FILTERS);
  };

  const handleBookClick = (event) => {
    if (!isAuthenticated) {
      onRequireAuth(() => setSelectedEvent(event));
      return;
    }
    setSelectedEvent(event);
  };

  const handleBooked = (booking, event) => {
    onNotify?.(
      'success',
      `Booked ${booking.tickets} ticket${booking.tickets > 1 ? 's' : ''} for "${event.name}"!`
    );
    loadEvents(filters);
  };

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 px-6 py-8 text-white shadow-md sm:px-8">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-indigo-100">
            Live Ticket Marketplace
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Discover &amp; Book Upcoming Events
          </h1>
          <p className="mt-2 text-sm text-indigo-100 sm:text-base">
            Browse concerts, conferences, sports, and live arts. Filter by venue, category, date, or
            price and reserve your seats instantly.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-name" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Event Keyword
            </label>
            <input
              id="filter-name"
              type="text"
              value={filters.name}
              onChange={(e) => handleFilterChange('name', e.target.value)}
              placeholder="Search by event name..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="filter-venue" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Venue
            </label>
            <input
              id="filter-venue"
              type="text"
              value={filters.venue}
              onChange={(e) => handleFilterChange('venue', e.target.value)}
              placeholder="Any venue..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="filter-category" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Category
            </label>
            <select
              id="filter-category"
              value={filters.category}
              onChange={(e) => handleFilterChange('category', e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Categories</option>
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-min-price" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Min ($)
              </label>
              <input
                id="filter-min-price"
                type="number"
                min={0}
                step="0.01"
                value={filters.minPrice}
                onChange={(e) => handleFilterChange('minPrice', e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label htmlFor="filter-max-price" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Max ($)
              </label>
              <input
                id="filter-max-price"
                type="number"
                min={0}
                step="0.01"
                value={filters.maxPrice}
                onChange={(e) => handleFilterChange('maxPrice', e.target.value)}
                placeholder="500"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-start-date" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Start Date
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={filters.startDate}
              onChange={(e) => handleFilterChange('startDate', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="filter-end-date" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              End Date
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={filters.endDate}
              onChange={(e) => handleFilterChange('endDate', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-end gap-2 sm:col-span-2">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              Search Events
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
            >
              Reset Filters
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="h-4 w-24 rounded bg-slate-200" />
              <div className="mt-4 h-6 w-3/4 rounded bg-slate-200" />
              <div className="mt-3 h-4 w-1/2 rounded bg-slate-100" />
              <div className="mt-12 h-10 w-full rounded-xl bg-slate-100" />
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <h3 className="text-base font-semibold text-slate-900">No upcoming events match your search</h3>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing some filters or check back later for new announcements.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-4 rounded-xl bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => {
            const started = isEventPast(event.date_time);
            const soldOut = event.seats_available <= 0;
            const disabled = started || soldOut;
            const categoryBadge = CATEGORY_COLORS[event.category] || 'bg-slate-100 text-slate-800';

            return (
              <article
                key={event.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-slate-500">
                      {event.event_code}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${categoryBadge}`}>
                      {event.category}
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-slate-900">{event.name}</h2>

                  <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                    <div className="flex items-center gap-2">
                      <svg className="h-4 w-4 shrink-0 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <span>{event.venue}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <svg className="h-4 w-4 shrink-0 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span>{formatDateTime(event.date_time)}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs text-slate-500">Ticket Price</span>
                      <p className="text-xl font-bold text-slate-900">
                        {formatCurrency(event.ticket_price)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-500">Availability</span>
                      <p
                        className={`text-sm font-semibold ${
                          soldOut ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {soldOut ? '0 seats left' : `${event.seats_available} seats`}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleBookClick(event)}
                    className={`mt-4 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                      disabled
                        ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                        : 'bg-indigo-600 text-white shadow-xs hover:bg-indigo-700'
                    }`}
                  >
                    {started ? 'Event Started' : soldOut ? 'Sold Out' : 'Book Tickets'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <BookTicketsModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onBooked={handleBooked}
      />
    </section>
  );
}
