import { useState, type FormEvent } from 'react';
import { Search, ThumbsUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicHeader } from '../components/PublicHeader';
import {
  formatTimestamp,
  getCategoryLabel,
  getStatusColorClasses,
} from '../constants/campus';
import { useAuth } from '../context/AuthContext';
import {
  findComplaintSummaryByCode,
  upvoteComplaintSummary,
} from '../services/complaintService';
import { getFriendlyErrorMessage } from '../services/firebase';
import type { ComplaintSummary } from '../types';

export function TrackComplaintPage() {
  const { profile } = useAuth();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ComplaintSummary | null>(null);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [upvoteMsg, setUpvoteMsg] = useState('');
  const [upvoting, setUpvoting] = useState(false);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setUpvoteMsg('');
    setSearched(false);
    if (!code.trim()) return;

    setLoading(true);
    try {
      const found = await findComplaintSummaryByCode(code);
      setResult(found);
      setSearched(true);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Please sign in to look up live ticket summaries.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleUpvote = async () => {
    if (!result || !profile) return;
    setUpvoting(true);
    setError('');
    setUpvoteMsg('');
    try {
      const res = await upvoteComplaintSummary({
        summaryDocId: result.id,
        complaintId: result.complaintId,
        user: profile,
      });
      setResult({
        ...result,
        upvoteCount: res.newCount,
        priorityScore: res.newPriorityScore,
      });
      setUpvoteMsg('Confirmation recorded. Priority updated.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not record confirmation.'));
    } finally {
      setUpvoting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="flex-1 max-w-[760px] w-full mx-auto px-6 py-12">
        <div className="mb-8">
          <p className="text-xs font-medium text-slate-500">Ticket Lookup</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Track a campus complaint
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Enter a CampusEye reference ID (for example, <span className="font-mono">CE-2026-0001</span>) to view the latest non-PII status and upvote active issues.
          </p>
        </div>

        {!profile && (
          <div className="mb-6 p-4 bg-white border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-sm text-slate-700">
            <span>Sign in with your campus account to query live complaint status records.</span>
            <Link
              to="/login"
              className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
            >
              Sign In
            </Link>
          </div>
        )}

        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="CE-2026-0001"
              className="w-full h-11 pl-10 pr-4 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !profile}
            className="h-11 px-6 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading ? 'Searching…' : 'Check Status'}
          </button>
        </form>

        {error && (
          <div className="mt-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {upvoteMsg && (
          <div className="mt-5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
            {upvoteMsg}
          </div>
        )}

        {searched && !result && !error && (
          <div className="mt-8 p-8 bg-white border border-slate-200 rounded-xl text-center">
            <h2 className="text-base font-semibold text-slate-900">No ticket found</h2>
            <p className="text-sm text-slate-600 mt-1">
              Double-check the reference ID format (e.g. CE-2026-0001) and try again.
            </p>
          </div>
        )}

        {result && (
          <div className="mt-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="font-mono text-xs text-slate-500">{result.complaintId}</p>
                <h2 className="text-xl font-semibold text-slate-900 mt-1">{result.title}</h2>
                <p className="text-xs text-slate-500 mt-1.5">
                  {result.location}
                  <span aria-hidden="true" className="mx-2">·</span>
                  {getCategoryLabel(result.category)}
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span className="tabular-nums">{formatTimestamp(result.createdAt)}</span>
                </p>
              </div>
              <div className="text-right">
                <p className={`text-sm font-semibold ${getStatusColorClasses(result.status)}`}>
                  {result.status}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Priority {result.priorityScore ?? 0}/100
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{result.description}</p>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-slate-500 tabular-nums">
                {result.upvoteCount ?? 0} student confirmation(s)
              </p>
              {profile && result.status !== 'Resolved' && (
                <button
                  type="button"
                  disabled={upvoting}
                  onClick={() => void handleUpvote()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  {upvoting ? 'Saving…' : 'Me Too — Confirm Issue'}
                </button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
