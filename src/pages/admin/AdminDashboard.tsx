import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Database, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import {
  formatTimestamp,
  getCategoryLabel,
  getSeverityColorClasses,
  getStatusColorClasses,
} from '../../constants/campus';
import { useAuth } from '../../context/AuthContext';
import {
  clearDemoComplaints,
  listAllComplaints,
  seedAdminDemoComplaints,
} from '../../services/complaintService';
import { getFriendlyErrorMessage } from '../../services/firebase';
import { isComplaintOverdue } from '../../services/notificationService';
import type { Complaint } from '../../types';

export function AdminDashboard() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await listAllComplaints();
      setComplaints(rows);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not load campus complaints.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSeedDemo = async () => {
    if (!profile) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const count = await seedAdminDemoComplaints(profile);
      setNotice(`Added ${count} sample campus complaints for testing.`);
      await load();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not seed sample records.'));
    } finally {
      setBusy(false);
    }
  };

  const handleClearDemo = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const count = await clearDemoComplaints();
      setNotice(count > 0 ? `Removed ${count} sample record(s).` : 'No sample records found.');
      await load();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not remove sample records.'));
    } finally {
      setBusy(false);
    }
  };

  const pendingCount = complaints.filter((c) => c.status === 'Pending').length;
  const awaitingCount = complaints.filter((c) => c.status === 'Awaiting Verification').length;
  const overdueCount = complaints.filter((c) => isComplaintOverdue(c)).length;
  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;
  const hasDemos = complaints.some((c) => c.isDemo);

  const verificationQueue = complaints.filter((c) => c.status === 'Awaiting Verification');
  const priorityQueue = [...complaints]
    .filter((c) => c.status !== 'Resolved')
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, 8);

  return (
    <DashboardLayout
      title="Administrator Overview"
      breadcrumb="Admin / Operations"
      actions={
        <div className="flex items-center gap-2">
          {hasDemos ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleClearDemo()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Samples
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSeedDemo()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              Load Sample Data
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Pending Triage', value: pendingCount, hint: `${overdueCount} overdue (>48h)` },
            { label: 'Awaiting Verification', value: awaitingCount, hint: 'Needs photo review' },
            { label: 'Resolved Total', value: resolvedCount, hint: 'Verified complete' },
            { label: 'All Tickets', value: complaints.length, hint: 'Campus-wide records' },
          ].map((stat) => (
            <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">{stat.label}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
                {loading ? '—' : stat.value}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">{stat.hint}</p>
            </div>
          ))}
        </div>

        {verificationQueue.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Ready for resolution verification</h2>
              <span className="text-xs font-mono tabular-nums text-violet-700 font-semibold">
                {verificationQueue.length} pending review
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {verificationQueue.map((c) => (
                <div key={c.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      <span className="font-mono text-xs text-slate-500 mr-2">{c.complaintId}</span>
                      {c.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {c.location} · Submitted by {c.assignedStaffName || 'Maintenance Staff'}
                    </p>
                  </div>
                  <Link
                    to={`/admin/complaint/${c.id}`}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
                  >
                    Review Proof
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Highest priority open complaints</h2>
            <Link
              to="/admin/complaints"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              Manage all
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading complaints…</div>
          ) : priorityQueue.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-900">No open complaints</p>
              <p className="text-xs text-slate-500 mt-1">
                New student submissions appear here immediately, ranked by priority score.
              </p>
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
                    <th className="py-3 px-5">Assigned</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {priorityQueue.map((c) => {
                    const overdue = isComplaintOverdue(c);
                    return (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-3 px-5 font-mono text-xs whitespace-nowrap">
                          <Link to={`/admin/complaint/${c.id}`} className="font-semibold text-slate-900 hover:underline">
                            {c.complaintId}
                          </Link>
                          {overdue && <span className="block text-[10px] text-red-600 font-semibold">Overdue</span>}
                        </td>
                        <td className="py-3 px-5">
                          <Link to={`/admin/complaint/${c.id}`} className="font-medium text-slate-900 hover:underline">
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
                        <td className="py-3 px-5 text-xs text-slate-600 whitespace-nowrap">
                          {c.assignedStaffName || 'Unassigned'}
                        </td>
                        <td className={`py-3 px-5 text-xs font-semibold whitespace-nowrap ${getStatusColorClasses(c.status)}`}>
                          {c.status}
                        </td>
                        <td className="py-3 px-5 text-xs text-slate-500 text-right whitespace-nowrap tabular-nums">
                          {formatTimestamp(c.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
