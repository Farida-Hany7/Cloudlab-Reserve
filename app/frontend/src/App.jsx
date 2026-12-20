import { useState, useEffect, useCallback } from 'react';
import { FlaskConical, GraduationCap, Wrench, X } from 'lucide-react';
import CatalogPage from './pages/CatalogPage.jsx';
import ReservationsPage from './pages/ReservationsPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import AuditLogsPage from './pages/AuditLogsPage.jsx';
import AgentPage from './pages/AgentPage.jsx';

export const ROLES = {
  user: { label: 'Student / Faculty', icon: GraduationCap },
  engineer: { label: 'Lab Engineer', icon: Wrench },
};

export function useToast() {
  const [toasts, setToasts] = useState([]);
  const pushToast = useCallback((type, message) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 5000);
  }, []);
  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  return { toasts, pushToast, dismissToast };
}

const TABS = [
  { id: 'catalog', label: 'Equipment Catalog' },
  { id: 'reservations', label: 'My Reservations' },
  { id: 'agent', label: 'AI Assistant' },
  { id: 'admin', label: 'Lab Engineer Dashboard', engineerOnly: true },
  { id: 'audit', label: 'Audit Logs', engineerOnly: true },
];

function ToastStack({ toasts, onDismiss }) {
  const styles = {
    success: 'bg-emerald-600',
    error: 'bg-red-600',
    info: 'bg-sky-600',
  };
  return (
    <div className="fixed top-4 right-4 z-50 space-y-2 w-80">
      {toasts.map((t) => (
        <div key={t.id} className={`${styles[t.type] || styles.info} text-white rounded-lg shadow-lg px-4 py-3 flex items-start justify-between gap-2 text-sm`}>
          <span>{t.message}</span>
          <button onClick={() => onDismiss(t.id)} className="opacity-75 hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [role, setRole] = useState(() => localStorage.getItem('cloudlab-role') || 'user');
  const [tab, setTab] = useState('catalog');
  const { toasts, pushToast, dismissToast } = useToast();

  useEffect(() => {
    localStorage.setItem('cloudlab-role', role);
    if (role !== 'engineer' && (tab === 'admin' || tab === 'audit')) {
      setTab('catalog');
    }
  }, [role, tab]);

  const visibleTabs = TABS.filter((t) => !t.engineerOnly || role === 'engineer');

  return (
    <div className="min-h-screen">
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      <header className="bg-slate-900 text-white shadow-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FlaskConical className="text-emerald-400" size={26} />
            <div>
              <h1 className="font-bold text-lg leading-tight">CloudLab Reserve</h1>
              <p className="text-xs text-slate-400">CSE363 &middot; Smart Campus Lab Booking</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 hidden sm:inline">Viewing as</span>
            <div className="flex bg-slate-800 rounded-lg p-1">
              {Object.entries(ROLES).map(([key, { label, icon: Icon }]) => (
                <button
                  key={key}
                  onClick={() => setRole(key)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    role === key ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <nav className="max-w-7xl mx-auto px-4 pb-2 flex gap-1 overflow-x-auto">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                tab === t.id ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {tab === 'catalog' && <CatalogPage role={role} pushToast={pushToast} />}
        {tab === 'reservations' && <ReservationsPage role={role} pushToast={pushToast} />}
        {tab === 'agent' && <AgentPage role={role} pushToast={pushToast} />}
        {tab === 'admin' && role === 'engineer' && <AdminPage role={role} pushToast={pushToast} />}
        {tab === 'audit' && role === 'engineer' && <AuditLogsPage role={role} />}
      </main>
    </div>
  );
}