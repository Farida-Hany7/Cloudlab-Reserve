import { useState, useEffect } from 'react';
import { ScrollText } from 'lucide-react';
import client from '../api/client.js';

const ACTION_STYLES = {
  SEED_DATA: 'bg-slate-200 text-slate-700',
  RESERVATION_CREATED: 'bg-sky-100 text-sky-800',
  RESERVATION_APPROVED: 'bg-emerald-100 text-emerald-800',
  RESERVATION_REJECTED: 'bg-red-100 text-red-800',
  RESERVATION_CANCELLED: 'bg-amber-100 text-amber-800',
  EQUIPMENT_CREATED: 'bg-indigo-100 text-indigo-800',
  EQUIPMENT_UPDATED: 'bg-indigo-100 text-indigo-800',
  EQUIPMENT_DELETED: 'bg-red-100 text-red-800',
  EQUIPMENT_STATUS_CHANGED: 'bg-amber-100 text-amber-800',
  MANUAL_UPLOADED: 'bg-teal-100 text-teal-800',
  MANUAL_ACCESSED: 'bg-teal-100 text-teal-800',
};

const fmt = (iso) => new Date(iso).toLocaleString();

export default function AuditLogsPage({ role }) {
  const [logs, setLogs] = useState([]);
  const [actionFilter, setActionFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    client.get('/audit-logs')
      .then((res) => setLogs(res.data))
      .catch(() => setError('Could not load audit logs. Is the backend running?'));
  }, []);

  const actions = ['All', ...new Set(logs.map((l) => l.action))];
  const filtered = logs.filter((l) => {
    const matchesAction = actionFilter === 'All' || l.action === actionFilter;
    const q = search.toLowerCase();
    const matchesSearch = !q || l.details.toLowerCase().includes(q) || l.actor.toLowerCase().includes(q);
    return matchesAction && matchesSearch;
  });

  return (
    <div>
      <div className="flex items-center gap-2 mb-5">
        <ScrollText className="text-emerald-600" size={22} />
        <h2 className="text-xl font-bold text-slate-900">Audit Logs</h2>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 mb-6 flex flex-wrap gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search details or actor…"
          className="flex-1 min-w-[200px] border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm">
          {actions.map((a) => <option key={a}>{a === 'All' ? 'All Actions' : a}</option>)}
        </select>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm mb-4">{error}</div>}

      {filtered.length === 0 ? (
        <div className="text-center text-slate-500 py-16">{error ? 'No logs to show.' : 'No log entries match your filters.'}</div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Details</th>
                <th className="px-4 py-3 font-medium">Actor</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{fmt(l.timestamp)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${ACTION_STYLES[l.action] || 'bg-slate-100 text-slate-700'}`}>
                      {l.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{l.details}</td>
                  <td className="px-4 py-3 text-slate-600">{l.actor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
