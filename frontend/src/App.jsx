import { useCallback, useEffect, useRef, useState } from 'react';
import AuthModal from './components/AuthModal';
import Navbar from './components/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import AdminDashboardPage from './pages/AdminDashboardPage';
import BookingsPage from './pages/BookingsPage';
import EventsPage from './pages/EventsPage';

function AppShell() {
  const { isAuthenticated, isAdmin } = useAuth();
  const [activeView, setActiveView] = useState('events');
  const [authModal, setAuthModal] = useState({ open: false, mode: 'login' });
  const [toast, setToast] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const pendingActionRef = useRef(null);

  useEffect(() => {
    if (!isAuthenticated && activeView === 'bookings') {
      setActiveView('events');
    }
    if (!isAdmin && activeView === 'admin') {
      setActiveView('events');
    }
  }, [isAuthenticated, isAdmin, activeView]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
  }, []);

  const openAuthModal = useCallback((mode = 'login', onAuthenticated = null) => {
    pendingActionRef.current = onAuthenticated;
    setAuthModal({ open: true, mode });
  }, []);

  const handleNavigate = (view) => {
    if (view === 'bookings' && !isAuthenticated) {
      openAuthModal('login', () => setActiveView('bookings'));
      return;
    }
    if (view === 'admin' && !isAdmin) {
      setActiveView('events');
      return;
    }
    setActiveView(view);
  };

  const handleAuthSuccess = (signedInUser) => {
    notify('success', `Signed in as ${signedInUser.name}`);
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (pending) {
      pending(signedInUser);
    }
  };

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenAuth={(mode) => openAuthModal(mode)}
      />

      {toast && (
        <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium shadow-xs ${
              toast.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-4 text-xs opacity-70 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {activeView === 'events' && (
          <EventsPage
            onRequireAuth={(afterLogin) => openAuthModal('login', afterLogin)}
            onNotify={notify}
            refreshKey={refreshKey}
          />
        )}

        {activeView === 'bookings' && isAuthenticated && (
          <BookingsPage onNotify={notify} onBookingsChanged={triggerRefresh} />
        )}

        {activeView === 'admin' && isAdmin && (
          <AdminDashboardPage onNotify={notify} onEventsChanged={triggerRefresh} />
        )}
      </main>

      <AuthModal
        isOpen={authModal.open}
        initialMode={authModal.mode}
        onClose={() => {
          pendingActionRef.current = null;
          setAuthModal((prev) => ({ ...prev, open: false }));
        }}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
