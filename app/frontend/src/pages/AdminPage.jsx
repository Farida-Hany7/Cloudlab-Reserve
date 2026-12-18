import { useState, useEffect } from 'react';
import { Check, X, Wrench, Pencil, Upload, FileText, Ban } from 'lucide-react';
import client from '../api/client.js';
import EquipmentModal from '../components/EquipmentModal.jsx';

const STATUS_STYLES = {
  'Pending Approval': 'bg-amber-100 text-amber-800',
  Approved: 'bg-emerald-100 text-emerald-800',
  Rejected: 'bg-red-100 text-red-800',
  Cancelled: 'bg-slate-200 text-slate-600',
};

const fmt = (iso) => new Date(iso).toLocaleString(undefined, {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
});

export default function AdminPage({ role, pushToast }) {
  const [reservations, setReservations] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [uploadTarget, setUploadTarget] = useState(null);
  const [manualFile, setManualFile] = useState(null);
  const [loading, setLoading] = useState(true);

  const headers = { 'X-User-Role': 'Lab Engineer' };

  const load = async () => {
    try {
      const [resRes, eqRes] = await Promise.all([
        client.get('/reservations'),
        client.get('/equipment'),
      ]);
      setReservations(resRes.data);
      setEquipment(eqRes.data);
    } catch {
      pushToast('error', 'Could not load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const decide = async (id, action) => {
    try {
      await client.patch(`/reservations/${id}/${action}`, {}, { headers });
      pushToast('success', `Reservation #${id} ${action}d.`);
      load();
    } catch (err) {
      pushToast('error', err.response?.data?.error || `Could not ${action} reservation`);
      load();
    }
  };

  const toggleStatus = async (item) => {
    const next = item.status === 'Available' ? 'Under Maintenance' : 'Available';
    try {
      await client.patch(`/equipment/${item.id}/status`, { status: next }, { headers });
      pushToast('success', `"${item.name}" set to ${next}.`);
      load();
    } catch (err) {
      pushToast('error', err.response?.data?.error || 'Could not update status');
    }
  };

  const uploadManual = async () => {
    if (!manualFile) {
      pushToast('error', 'Choose a PDF, PNG, or JPG file first.');
      return;
    }
    const fd = new FormData();
    fd.append('manual', manualFile);
    try {
      await client.post(`/equipment/${uploadTarget.id}/manual`, fd, {
        headers: { ...headers, 'Content-Type': 'multipart/form-data' },
      });
      pushToast('success', `Manual uploaded for "${uploadTarget.name}".`);
      setUploadTarget(null);
      setManualFile(null);
      load();
    } catch (err) {
      if (err.response?.status === 503) {
        pushToast('error', err.response.data.error);
      } else {
        pushToast('error', err.response?.data?.error || 'Manual upload failed');
      }
    }
  };

  if (loading) {
    return <div className="text-center text-slate-500 py-20">Loading dashboard…</div>;
  }

  const pending = reservations.filter((r) => r.status === 'Pending Approval');
  const other = reservations.filter((r) => r.status !== 'Pending Approval');

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-xl font-bold text-slate-900 mb-4">
          Pending Requests <span className="text-sm font-normal text-slate-500">({pending.length})</span>
        </h2>
        {pending.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
            No pending requests to review.
          </div>
        ) : (
          <div className="space-y-3">
            {pending.map((r) => (
              <div key={r.id} className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">{r.equipment_name}</p>
                  <p className="text-xs text-slate-500">
                    {r.requester_name} ({r.requester_role}) &middot; {fmt(r.start_time)} → {fmt(r.end_time)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => decide(r.id, 'approve')} className="flex items-center gap-1 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700">
                    <Check size={15} /> Approve
                  </button>
                  <button onClick={() => decide(r.id, 'reject')} className="flex items-center gap-1 px-4 py-2 rounded-lg border border-red-300 text-red-600 text-sm font-medium hover:bg-red-50">
                    <X size={15} /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-slate-900">Equipment Management</h2>
          <button
            onClick={() => { setEditing(null); setShowEditModal(true); }}
            className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
          >
            Add Equipment
          </button>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Manual</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {equipment.map((item) => (
                <tr key={item.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{item.name}</td>
                  <td className="px-4 py-3 text-slate-600">{item.category}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[item.status] ? (item.status === 'Available' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800') : 'bg-slate-100'}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.s3_manual_key ? <FileText size={15} className="inline text-emerald-600" /> : <span className="text-slate-400">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => { setUploadTarget(item); setManualFile(null); }}
                        title="Upload manual"
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 text-xs font-medium hover:bg-slate-50"
                      >
                        <Upload size={13} /> Upload
                      </button>
                      <button
                        onClick={() => toggleStatus(item)}
                        title="Toggle maintenance status"
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 text-amber-700 text-xs font-medium hover:bg-amber-50"
                      >
                        <Wrench size={13} /> {item.status === 'Available' ? 'Maintain' : 'Restore'}
                      </button>
                      <button
                        onClick={() => { setEditing(item); setShowEditModal(true); }}
                        title="Edit equipment"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 text-xs font-medium hover:bg-slate-50"
                      >
                        <Pencil size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-slate-900 mb-4">Resolved Requests</h2>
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
              {other.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{r.equipment_name}</td>
                  <td className="px-4 py-3">{r.requester_name}</td>
                  <td className="px-4 py-3 text-slate-600">{fmt(r.start_time)} → {fmt(r.end_time)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[r.status] || 'bg-slate-100'}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {(r.status === 'Approved' || r.status === 'Pending Approval') && (
                      <button
                        onClick={() => decide(r.id, 'cancel')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs font-medium hover:bg-red-50"
                      >
                        <Ban size={13} /> Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {showEditModal && (
        <EquipmentModal
          equipment={editing}
          onClose={() => setShowEditModal(false)}
          onSaved={() => {
            setShowEditModal(false);
            pushToast('success', editing ? 'Equipment updated.' : 'Equipment added.');
            load();
          }}
        />
      )}

      {uploadTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setUploadTarget(null)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg text-slate-900 mb-1">Upload Manual</h3>
            <p className="text-sm text-slate-500 mb-4">{uploadTarget.name}</p>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              onChange={(e) => setManualFile(e.target.files[0] || null)}
              className="w-full text-sm text-slate-600 border border-slate-300 rounded-lg px-3 py-2 mb-4 file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:bg-slate-100 file:text-slate-700 file:text-sm"
            />
            <div className="flex gap-3">
              <button onClick={() => setUploadTarget(null)} className="flex-1 px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-600 hover:bg-slate-50">
                Cancel
              </button>
              <button onClick={uploadManual} className="flex-1 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700">
                Upload
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
