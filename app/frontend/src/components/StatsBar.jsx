import { useEffect, useState } from 'react';
import { Cpu, CheckCircle2, Clock, Wrench } from 'lucide-react';

export default function StatsBar({ equipment, reservations }) {
  const [stats, setStats] = useState([
    { label: 'Total Equipment', value: 0, icon: Cpu, color: 'bg-sky-500' },
    { label: 'Available', value: 0, icon: CheckCircle2, color: 'bg-emerald-500' },
    { label: 'Pending Requests', value: 0, icon: Clock, color: 'bg-amber-500' },
    { label: 'Under Maintenance', value: 0, icon: Wrench, color: 'bg-red-500' },
  ]);

  useEffect(() => {
    setStats((prev) => prev.map((s) => {
      let value = 0;
      if (s.label === 'Total Equipment') value = equipment.length;
      if (s.label === 'Available') value = equipment.filter((e) => e.status === 'Available').length;
      if (s.label === 'Pending Requests') value = reservations.filter((r) => r.status === 'Pending Approval').length;
      if (s.label === 'Under Maintenance') value = equipment.filter((e) => e.status === 'Under Maintenance').length;
      return { ...s, value };
    }));
  }, [equipment, reservations]);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {stats.map(({ label, value, icon: Icon, color }) => (
        <div key={label} className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-4 border border-slate-200">
          <div className={`${color} p-3 rounded-lg text-white`}>
            <Icon size={22} />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900">{value}</p>
            <p className="text-xs text-slate-500 font-medium">{label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
