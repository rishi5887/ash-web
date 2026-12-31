import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import {
  formatTimestamp,
  getCategoryLabel,
  getStatusColorClasses,
  STATUS_OPTIONS,
} from '../../constants/campus';
import { useAuth } from '../../context/AuthContext';
import { listAssignedComplaints } from '../../services/complaintService';
import { getFriendlyErrorMessage } from '../../services/firebase';
import type { Complaint } from '../../types';

export function MyAssignmentsPage() {
  const { profile } = useAuth();
  const [assignments, setAssignments] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (!profile) return;
    let active = true;
    listAssignedComplaints(profile.uid)
      .then((rows) => {
        if (active) setAssignments(rows);
      })
      .catch((err) => {
        if (active) setError(getFriendlyErrorMessage(err, 'Could not load assignments.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile]);

  const filtered = useMemo(
    () =>
      statusFilter === 'all'
        ? assignments
        : assignments.filter((a) => a.status === statusFilter),
    [assignments, statusFilter]
  );

  return (
    <DashboardLayout title="My Assignments" breadcrumb="Staff / Work Orders">
      <div className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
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

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No assignments found for this filter.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Ticket</th>
                    <th className="py-3 px-5">Issue</th>
                    <th className="py-3 px-5">Location</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-3 px-5 font-mono text-xs whitespace-nowrap">
                        <Link to={`/maintenance/complaint/${c.id}`} className="font-semibold text-slate-900 hover:underline">
                          {c.complaintId}
                        </Link>
                      </td>
                      <td className="py-3 px-5">
                        <Link to={`/maintenance/complaint/${c.id}`} className="font-medium text-slate-900 hover:underline">
                          {c.title}
                        </Link>
                        <p className="text-xs text-slate-500">{getCategoryLabel(c.category)}</p>
                      </td>
                      <td className="py-3 px-5 text-xs text-slate-600 whitespace-nowrap">{c.location}</td>
                      <td className={`py-3 px-5 text-xs font-semibold whitespace-nowrap ${getStatusColorClasses(c.status)}`}>
                        {c.status}
                      </td>
                      <td className="py-3 px-5 text-xs text-slate-500 text-right whitespace-nowrap tabular-nums">
                        {formatTimestamp(c.updatedAt)}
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
