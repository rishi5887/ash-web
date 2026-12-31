import { useEffect, useMemo, useState } from 'react';
import { ThumbsUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CampusMap } from '../components/CampusMap';
import { DashboardLayout } from '../components/DashboardLayout';
import { PublicHeader } from '../components/PublicHeader';
import {
  CATEGORY_OPTIONS,
  getCategoryLabel,
  getStatusColorClasses,
  STATUS_OPTIONS,
} from '../constants/campus';
import { useAuth } from '../context/AuthContext';
import {
  listComplaintSummaries,
  upvoteComplaintSummary,
} from '../services/complaintService';
import { getFriendlyErrorMessage } from '../services/firebase';
import type { ComplaintSummary } from '../types';

export function CampusMapPage() {
  const { profile } = useAuth();
  const [summaries, setSummaries] = useState<ComplaintSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [upvotingId, setUpvotingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!profile) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    listComplaintSummaries()
      .then((data) => {
        if (active) setSummaries(data);
      })
      .catch((err) => {
        if (active) setError(getFriendlyErrorMessage(err, 'Unable to load campus map data.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile]);

  const filtered = useMemo(() => {
    return summaries.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      return true;
    });
  }, [summaries, statusFilter, categoryFilter]);

  const handleUpvote = async (item: ComplaintSummary) => {
    if (!profile) return;
    setUpvotingId(item.id);
    setNotice('');
    setError('');
    try {
      const res = await upvoteComplaintSummary({
        summaryDocId: item.id,
        complaintId: item.complaintId,
        user: profile,
      });
      setSummaries((prev) =>
        prev.map((s) =>
          s.id === item.id
            ? { ...s, upvoteCount: res.newCount, priorityScore: res.newPriorityScore }
            : s
        )
      );
      setNotice(`Confirmed ${item.complaintId}. Priority is now ${res.newPriorityScore}/100.`);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not upvote this issue.'));
    } finally {
      setUpvotingId(null);
    }
  };

  const body = (
    <div className="space-y-6">
      {!profile && (
        <div className="p-4 bg-white border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-sm text-slate-700">
          <span>Sign in to view live campus issue markers and upvote active reports.</span>
          <Link
            to="/login"
            className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            Sign In
          </Link>
        </div>
      )}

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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              statusFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Statuses
          </button>
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-9 px-3 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-slate-900"
        >
          <option value="all">All categories</option>
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <CampusMap summaries={filtered} heightClass="h-[440px]" />

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Campus issue summaries</h2>
          <span className="text-xs text-slate-500 tabular-nums">{filtered.length} shown</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading summaries…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {profile ? 'No complaints match these filters.' : 'Building reference pins are shown above.'}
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
                  <th className="py-3 px-5 text-right">Confirmations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-3 px-5 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {item.complaintId}
                    </td>
                    <td className="py-3 px-5">
                      <p className="font-medium text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-500">{getCategoryLabel(item.category)}</p>
                    </td>
                    <td className="py-3 px-5 text-xs text-slate-600 whitespace-nowrap">
                      {item.location}
                    </td>
                    <td className={`py-3 px-5 text-xs font-semibold whitespace-nowrap ${getStatusColorClasses(item.status)}`}>
                      {item.status}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <span className="font-mono tabular-nums text-xs text-slate-700">
                          {item.upvoteCount ?? 0}
                        </span>
                        {profile && item.status !== 'Resolved' && (
                          <button
                            type="button"
                            disabled={upvotingId === item.id}
                            onClick={() => void handleUpvote(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                          >
                            <ThumbsUp className="w-3 h-3" />
                            Me Too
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
    </div>
  );

  if (profile) {
    return (
      <DashboardLayout title="Campus Issue Map" breadcrumb="VTU Kalaburagi / Live Heatmap">
        {body}
      </DashboardLayout>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="max-w-[1200px] w-full mx-auto px-6 py-10">
        <div className="mb-6">
          <p className="text-xs font-medium text-slate-500">VTU Regional Campus Kalaburagi</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Campus Issue Map
          </h1>
        </div>
        {body}
      </main>
    </div>
  );
}
