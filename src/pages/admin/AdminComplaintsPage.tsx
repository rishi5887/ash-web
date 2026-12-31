import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import {
  CATEGORY_OPTIONS,
  formatTimestamp,
  getCategoryLabel,
  getSeverityColorClasses,
  getStatusColorClasses,
  STATUS_OPTIONS,
} from '../../constants/campus';
import { listAllComplaints } from '../../services/complaintService';
import { getFriendlyErrorMessage } from '../../services/firebase';
import { isComplaintOverdue } from '../../services/notificationService';
import type { Complaint } from '../../types';

export function AdminComplaintsPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'priority' | 'recent'>('priority');

  useEffect(() => {
    let active = true;
    listAllComplaints()
      .then((rows) => {
        if (active) setComplaints(rows);
      })
      .catch((err) => {
        if (active) setError(getFriendlyErrorMessage(err, 'Unable to load complaints.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = complaints.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.complaintId.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.studentName.toLowerCase().includes(q) ||
        (c.assignedStaffName ?? '').toLowerCase().includes(q)
      );
    });
    if (sortBy === 'priority') {
      return [...list].sort((a, b) => b.priorityScore - a.priorityScore);
    }
    return list;
  }, [complaints, search, statusFilter, categoryFilter, sortBy]);

  return (
    <DashboardLayout title="All Complaints" breadcrumb="Admin / Complaints Queue">
      <div className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="all">All categories</option>
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'priority' | 'recent')}
              className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="priority">Sort: Priority</option>
              <option value="recent">Sort: Newest</option>
            </select>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, student, spot…"
                className="h-9 w-52 pl-9 pr-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No complaints match your filters.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Ticket</th>
                    <th className="py-3 px-5">Issue</th>
                    <th className="py-3 px-5">Reporter</th>
                    <th className="py-3 px-5">Priority</th>
                    <th className="py-3 px-5">Staff</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((c) => {
                    const overdue = isComplaintOverdue(c);
                    return (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-3 px-5 font-mono text-xs whitespace-nowrap">
                          <Link to={`/admin/complaint/${c.id}`} className="font-semibold text-slate-900 hover:underline">
                            {c.complaintId}
                          </Link>
                          {overdue && <span className="block text-[10px] text-red-600 font-semibold">Overdue &gt;48h</span>}
                          {c.isDemo && <span className="block text-[10px] text-slate-400">Sample</span>}
                        </td>
                        <td className="py-3 px-5">
                          <Link to={`/admin/complaint/${c.id}`} className="font-medium text-slate-900 hover:underline">
                            {c.title}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {getCategoryLabel(c.category)} · {c.location}
                          </p>
                        </td>
                        <td className="py-3 px-5 text-xs text-slate-600 whitespace-nowrap">
                          {c.studentName}
                          <span className="block text-[11px] font-mono text-slate-400">{c.studentId}</span>
                        </td>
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
