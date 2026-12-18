import { useState, useEffect } from 'react';
import { CalendarDays, Ban, FileText } from 'lucide-react';
import client from '../api/client.js';

const STATUS_STYLES = {
  'Pending Approval': 'bg-amber-100 text-amber-800',
  Approved: 'bg-emerald-100 text-emerald-800',
  Rejected: 'bg-red-100 text-red-800',
  Cancelled: 'bg-slate-200 text-slate-600',
};

const fmt = (iso) => new Date(iso).toLocaleString(undefined, {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
});

export default function ReservationsPage({ role, pushToast }) {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const res = await client.get('/reservations');
      setReservations(res.data);
    } catch {
      pushToast('error', 'Could not load reservations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const cancel = async (id) => {
    try {
      await client.patch(`/reservations/${id}/cancel`, { requester_name: 'user' }, {
        headers: { 'X-User-Role': role === 'engineer' ? 'Lab Engineer' : 'Student' },
      });
      pushToast('success', `Reservation #${id} cancelled.`);
      load();
    } catch (err) {
      pushToast('error', err.response?.data?.error || 'Could not cancel reservation');
    }
  };

  const downloadManual = async (r) => {
    try {
      const res = await client.get(`/equipment/${r.equipment_id}/manual`, {
        headers: { 'X-User-Role': role === 'engineer' ? 'Lab Engineer' : 'Student' },
      });
      window.open(res.data.url, '_blank');
      pushToast('success', `Opening manual for "${r.equipment_name}" (link expires in ${res.data.expiresIn}s)`);
    } catch (err) {
      pushToast('error', err.response?.data?.error || 'Could not generate download link');
    }
  };

  if (loading) {
    return <div className="text-center text-slate-500 py-20">Loading reservations…</div>;
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-5">
        <CalendarDays className="text-emerald-600" size={22} />
        <h2 className="text-xl font-bold text-slate-900">My Reservations</h2>
      </div>

      {reservations.length === 0 ? (
        <div className="text-center text-slate-500 py-16">No reservations yet. Book equipment from the catalog.</div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Equipment</th>
                <th className="px-4 py-3 font-medium">Requester</th>
                <th className="px-4 py-3 font-medium">Time Slot</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {reservations.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{r.equipment_name}</p>
                    <p className="text-xs text-slate-500">{r.equipment_category}</p>
                  </td>
                  <td className="px-4 py-3">
                    {r.requester_name}
                    <span className="block text-xs text-slate-500">{r.requester_role}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {fmt(r.start_time)} → {fmt(r.end_time)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[r.status] || 'bg-slate-100'}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {r.status === 'Approved' && (
                        <button
                          onClick={() => cancel(r.id)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs font-medium hover:bg-red-50"
                        >
                          <Ban size={13} /> Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
