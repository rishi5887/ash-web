import { useEffect, useState } from 'react';
import { ArrowRight, FilePlus2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import {
  formatTimestamp,
  getCategoryLabel,
  getStatusColorClasses,
} from '../../constants/campus';
import { useAuth } from '../../context/AuthContext';
import { listStudentComplaints } from '../../services/complaintService';
import { getFriendlyErrorMessage } from '../../services/firebase';
import type { Complaint } from '../../types';

export function StudentDashboard() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!profile) return;
    let active = true;
    listStudentComplaints(profile.uid)
      .then((rows) => {
        if (active) setComplaints(rows);
      })
      .catch((err) => {
        if (active) setError(getFriendlyErrorMessage(err, 'Could not load your complaints.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile]);

  const counts = {
    total: complaints.length,
    pending: complaints.filter((c) => c.status === 'Pending').length,
    active: complaints.filter((c) => c.status === 'In Progress' || c.status === 'Awaiting Verification').length,
    resolved: complaints.filter((c) => c.status === 'Resolved').length,
  };

  return (
    <DashboardLayout
      title="Student Overview"
      breadcrumb={`Student / ${profile?.studentId ?? ''}`}
      actions={
        <Link
          to="/student/report"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          Report Issue
        </Link>
      }
    >
      <div className="space-y-6">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Submitted', value: counts.total },
            { label: 'Pending Review', value: counts.pending },
            { label: 'In Progress / Review', value: counts.active },
            { label: 'Resolved', value: counts.resolved },
          ].map((stat) => (
            <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">{stat.label}</p>
              <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
                {loading ? '—' : stat.value}
              </p>
            </div>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent submissions</h2>
            <Link
              to="/student/my-complaints"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading your complaints…</div>
          ) : complaints.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-900">No complaints submitted yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Spot a water leak, broken fixture, overflowing bin, or damaged walkway? Submit your first campus report with a photo and map pin.
              </p>
              <Link
                to="/student/report"
                className="inline-flex items-center gap-2 mt-4 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                Submit First Report
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Ticket</th>
                    <th className="py-3 px-5">Title</th>
                    <th className="py-3 px-5">Location</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {complaints.slice(0, 6).map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-3 px-5 font-mono text-xs whitespace-nowrap">
                        <Link to={`/student/complaint/${c.id}`} className="text-slate-900 font-semibold hover:underline">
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
