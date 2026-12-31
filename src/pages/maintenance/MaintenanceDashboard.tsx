import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import {
  formatTimestamp,
  getCategoryLabel,
  getStatusColorClasses,
} from '../../constants/campus';
import { useAuth } from '../../context/AuthContext';
import { listAssignedComplaints } from '../../services/complaintService';
import { getFriendlyErrorMessage } from '../../services/firebase';
import type { Complaint } from '../../types';

export function MaintenanceDashboard() {
  const { profile } = useAuth();
  const [assignments, setAssignments] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!profile) return;
    let active = true;
    listAssignedComplaints(profile.uid)
      .then((rows) => {
        if (active) setAssignments(rows);
      })
      .catch((err) => {
        if (active) setError(getFriendlyErrorMessage(err, 'Could not load your assignments.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile]);

  const pending = assignments.filter((c) => c.status === 'Pending').length;
  const inProgress = assignments.filter((c) => c.status === 'In Progress').length;
  const awaiting = assignments.filter((c) => c.status === 'Awaiting Verification').length;
  const resolved = assignments.filter((c) => c.status === 'Resolved').length;

  return (
    <DashboardLayout
      title="Maintenance Workspace"
      breadcrumb={`Staff / ${profile?.department ?? 'Maintenance'}`}
    >
      <div className="space-y-6">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'New Assignments', value: pending },
            { label: 'In Progress', value: inProgress },
            { label: 'Awaiting Verification', value: awaiting },
            { label: 'Resolved', value: resolved },
          ].map((stat) => (
            <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">{stat.label}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
                {loading ? '—' : stat.value}
              </p>
            </div>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Active assignments</h2>
            <Link
              to="/maintenance/my-assignments"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading assignments…</div>
          ) : assignments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No maintenance tasks are assigned to you right now.
            </div>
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
                  {assignments.slice(0, 8).map((c) => (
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
