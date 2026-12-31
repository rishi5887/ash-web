import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../../components/DashboardLayout';
import { buildAnalyticsSnapshot } from '../../services/analyticsService';
import { listAllComplaints } from '../../services/complaintService';
import { getFriendlyErrorMessage } from '../../services/firebase';
import type { Complaint } from '../../types';

export function AdminAnalyticsPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    listAllComplaints()
      .then((rows) => {
        if (active) setComplaints(rows);
      })
      .catch((err) => {
        if (active) setError(getFriendlyErrorMessage(err, 'Could not load analytics data.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const analytics = useMemo(() => buildAnalyticsSnapshot(complaints), [complaints]);

  return (
    <DashboardLayout title="Campus Analytics" breadcrumb="Admin / Insights">
      <div className="space-y-6">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Tickets', value: analytics.total },
            { label: 'Resolution Rate', value: analytics.total > 0 ? `${Math.round((analytics.resolved / analytics.total) * 100)}%` : '0%' },
            { label: 'Average Priority', value: `${analytics.avgPriority}/100` },
            { label: 'Avg Resolution Time', value: analytics.avgResolutionHours !== null ? `${analytics.avgResolutionHours}h` : '—' },
          ].map((item) => (
            <div key={item.label} className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">{item.label}</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
                {loading ? '—' : item.value}
              </p>
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Complaints by category</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.byCategory} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="count" name="Reported" fill="#0f172a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="resolved" name="Resolved" fill="#16a34a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Status distribution</h2>
            {analytics.byStatus.length === 0 ? (
              <div className="h-72 flex items-center justify-center text-sm text-slate-500">
                No complaint data yet.
              </div>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.byStatus}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={2}
                    >
                      {analytics.byStatus.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Most reported campus locations</h2>
          </div>
          {analytics.topLocations.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No location data available yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {analytics.topLocations.map((loc) => (
                <div key={loc.location} className="px-5 py-3 flex items-center justify-between text-sm">
                  <span className="text-slate-800">{loc.location}</span>
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-700">
                    {loc.count} report(s)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
