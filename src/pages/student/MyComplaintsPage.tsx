import { useEffect, useMemo, useState } from 'react';
import { FilePlus2, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import {
  formatTimestamp,
  getCategoryLabel,
  getSeverityColorClasses,
  getStatusColorClasses,
  STATUS_OPTIONS,
} from '../../constants/campus';
import { useAuth } from '../../context/AuthContext';
import { listStudentComplaints } from '../../services/complaintService';
import { getFriendlyErrorMessage } from '../../services/firebase';
import type { Complaint } from '../../types';

export function MyComplaintsPage() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [queryText, setQueryText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (!profile) return;
    let active = true;
    listStudentComplaints(profile.uid)
      .then((rows) => {
        if (active) setComplaints(rows);
      })
      .catch((err) => {
        if (active) setError(getFriendlyErrorMessage(err, 'Could not load complaints.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return complaints.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.complaintId.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q)
      );
    });
  }, [complaints, queryText, statusFilter]);

  return (
    <DashboardLayout
      title="My Complaints"
      breadcrumb="Student / History"
      actions={
        <Link
          to="/student/report"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          New Report
        </Link>
      }
    >
      <div className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                statusFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            {STATUS_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                  statusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search ID, title, or spot"
              className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No complaints match your current search or filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Ticket</th>
                    <th className="py-3 px-5">Issue</th>
                    <th className="py-3 px-5">Location</th>
                    <th className="py-3 px-5">Priority</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-3 px-5 font-mono text-xs whitespace-nowrap">
                        <Link to={`/student/complaint/${c.id}`} className="font-semibold text-slate-900 hover:underline">
                          {c.complaintId}
                        </Link>
                      </td>
                      <td className="py-3 px-5">
                        <Link to={`/student/complaint/${c.id}`} className="font-medium text-slate-900 hover:underline">
                          {c.title}
                        </Link>
                        <p className="text-xs text-slate-500">{getCategoryLabel(c.category)}</p>
                      </td>
                      <td className="py-3 px-5 text-xs text-slate-600 whitespace-nowrap">{c.location}</td>
                      <td className="py-3 px-5 text-xs whitespace-nowrap">
                        <span className={`font-semibold ${getSeverityColorClasses(c.priorityLabel)}`}>
                          {c.priorityLabel}
                        </span>
                        <span className="font-mono tabular-nums text-slate-400 ml-1.5">
                          {c.priorityScore}
                        </span>
                      </td>
                      <td className={`py-3 px-5 text-xs font-semibold whitespace-nowrap ${getStatusColorClasses(c.status)}`}>
                        {c.status}
                      </td>
                      <td className="py-3 px-5 text-xs text-slate-500 text-right whitespace-nowrap tabular-nums">
                        {formatTimestamp(c.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
