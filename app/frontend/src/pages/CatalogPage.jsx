import { useState, useEffect } from 'react';
import { Search, BookOpen, FileText, Wrench, Pencil, Plus } from 'lucide-react';
import client from '../api/client.js';
import StatsBar from '../components/StatsBar.jsx';
import BookingModal from '../components/BookingModal.jsx';
import EquipmentModal from '../components/EquipmentModal.jsx';

const STATUS_STYLES = {
  Available: 'bg-emerald-100 text-emerald-800',
  'Under Maintenance': 'bg-red-100 text-red-800',
};

export default function CatalogPage({ role, pushToast }) {
  const [equipment, setEquipment] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [booking, setBooking] = useState(null);
  const [editing, setEditing] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [eqRes, resRes] = await Promise.all([
        client.get('/equipment'),
        client.get('/reservations'),
      ]);
      setEquipment(eqRes.data);
      setReservations(resRes.data);
    } catch {
      pushToast('error', 'Could not load equipment. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const categories = ['All', ...new Set(equipment.map((e) => e.category))];
  const filtered = equipment.filter((e) => {
    const q = search.toLowerCase();
    const matchesSearch = !q || e.name.toLowerCase().includes(q) || (e.description || '').toLowerCase().includes(q);
    const matchesCategory = category === 'All' || e.category === category;
    const matchesStatus = statusFilter === 'All' || e.status === statusFilter;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const openBooking = (item) => setBooking(item);
  const openEdit = (item) => { setEditing(item); setShowEditModal(true); };
  const openAdd = () => { setEditing(null); setShowEditModal(true); };

  const handleDownload = async (item) => {
    try {
      const res = await client.get(`/equipment/${item.id}/manual`);
      window.open(res.data.url, '_blank');
      pushToast('success', `Opening manual for "${item.name}" (link expires in ${res.data.expiresIn}s)`);
      load();
    } catch (err) {
      pushToast('error', err.response?.data?.error || 'Could not generate download link');
    }
  };

  if (loading) {
    return <div className="text-center text-slate-500 py-20">Loading equipment…</div>;
  }

  return (
    <div>
      <StatsBar equipment={equipment} reservations={reservations} />

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 mb-6 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or description…"
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm">
          {categories.map((c) => <option key={c}>{c === 'All' ? 'All Categories' : c}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm">
          <option>All</option>
          <option>Available</option>
          <option>Under Maintenance</option>
        </select>
        {role === 'engineer' && (
          <button onClick={openAdd} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700">
            <Plus size={16} /> Add Equipment
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center text-slate-500 py-16">No equipment matches your filters.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <div key={item.id} className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-col hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-2 mb-2">
                <h3 className="font-semibold text-slate-900">{item.name}</h3>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${STATUS_STYLES[item.status] || 'bg-slate-100'}`}>
                  {item.status === 'Under Maintenance' && <Wrench size={11} className="inline mr-1 -mt-0.5" />}
                  {item.status}
                </span>
              </div>
              <span className="inline-block self-start px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-xs font-medium mb-2">{item.category}</span>
              <p className="text-sm text-slate-600 line-clamp-3 mb-4 flex-1">{item.description || 'No description.'}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => openBooking(item)}
                  disabled={item.status !== 'Available'}
                  className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
                >
                  <BookOpen size={15} /> Book Equipment
                </button>
                {item.s3_manual_key && (
                  <button
                    onClick={() => handleDownload(item)}
                    title="Download manual"
                    className="px-3 py-2 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
                  >
                    <FileText size={15} />
                  </button>
                )}
                {role === 'engineer' && (
                  <button
                    onClick={() => openEdit(item)}
                    title="Edit equipment"
                    className="px-3 py-2 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
                  >
                    <Pencil size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {booking && (
        <BookingModal
          equipment={booking}
          onClose={() => setBooking(null)}
          onBooked={() => {
            setBooking(null);
            pushToast('success', 'Reservation request submitted! Awaiting Lab Engineer approval.');
            load();
          }}
        />
      )}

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
    </div>
  );
}
