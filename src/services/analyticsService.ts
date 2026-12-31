import { CATEGORY_OPTIONS, toDateObject } from '../constants/campus';
import type { Complaint, ComplaintCategory } from '../types';

export interface CategoryStat {
  category: ComplaintCategory;
  name: string;
  count: number;
  resolved: number;
}

export interface StatusStat {
  name: string;
  value: number;
  color: string;
}

export interface DailyTrendStat {
  date: string;
  submitted: number;
  resolved: number;
}

export interface LocationStat {
  location: string;
  count: number;
}

export interface AnalyticsSnapshot {
  total: number;
  pending: number;
  inProgress: number;
  awaitingVerification: number;
  resolved: number;
  avgPriority: number;
  avgResolutionHours: number | null;
  byCategory: CategoryStat[];
  byStatus: StatusStat[];
  trend: DailyTrendStat[];
  topLocations: LocationStat[];
}

export function buildAnalyticsSnapshot(complaints: Complaint[]): AnalyticsSnapshot {
  const total = complaints.length;
  let pending = 0;
  let inProgress = 0;
  let awaitingVerification = 0;
  let resolved = 0;
  let prioritySum = 0;
  let resolutionHoursSum = 0;
  let resolutionCount = 0;

  const catMap = new Map<ComplaintCategory, { count: number; resolved: number }>();
  for (const opt of CATEGORY_OPTIONS) {
    catMap.set(opt.value, { count: 0, resolved: 0 });
  }

  const locationMap = new Map<string, number>();
  const dayMap = new Map<string, { submitted: number; resolved: number }>();

  for (const c of complaints) {
    prioritySum += c.priorityScore || 0;
    if (c.status === 'Pending') pending++;
    else if (c.status === 'In Progress') inProgress++;
    else if (c.status === 'Awaiting Verification') awaitingVerification++;
    else if (c.status === 'Resolved') resolved++;

    const catEntry = catMap.get(c.category) ?? { count: 0, resolved: 0 };
    catEntry.count++;
    if (c.status === 'Resolved') catEntry.resolved++;
    catMap.set(c.category, catEntry);

    locationMap.set(c.location, (locationMap.get(c.location) ?? 0) + 1);

    const created = toDateObject(c.createdAt);
    const updated = toDateObject(c.updatedAt);
    if (created) {
      const key = created.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const dayEntry = dayMap.get(key) ?? { submitted: 0, resolved: 0 };
      dayEntry.submitted++;
      if (c.status === 'Resolved') dayEntry.resolved++;
      dayMap.set(key, dayEntry);
    }

    if (c.status === 'Resolved' && created && updated) {
      const hours = Math.max(0.5, (updated.getTime() - created.getTime()) / (1000 * 60 * 60));
      resolutionHoursSum += hours;
      resolutionCount++;
    }
  }

  const byCategory: CategoryStat[] = CATEGORY_OPTIONS.map((opt) => ({
    category: opt.value,
    name: opt.label,
    count: catMap.get(opt.value)?.count ?? 0,
    resolved: catMap.get(opt.value)?.resolved ?? 0,
  }));

  const byStatus: StatusStat[] = [
    { name: 'Pending', value: pending, color: '#64748b' },
    { name: 'In Progress', value: inProgress, color: '#d97706' },
    { name: 'Awaiting Verification', value: awaitingVerification, color: '#7c3aed' },
    { name: 'Resolved', value: resolved, color: '#16a34a' },
  ].filter((item) => item.value > 0);

  const trend: DailyTrendStat[] = Array.from(dayMap.entries())
    .slice(-10)
    .map(([date, val]) => ({
      date,
      submitted: val.submitted,
      resolved: val.resolved,
    }));

  const topLocations: LocationStat[] = Array.from(locationMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([location, count]) => ({ location, count }));

  return {
    total,
    pending,
    inProgress,
    awaitingVerification,
    resolved,
    avgPriority: total > 0 ? Math.round(prioritySum / total) : 0,
    avgResolutionHours:
      resolutionCount > 0 ? Number((resolutionHoursSum / resolutionCount).toFixed(1)) : null,
    byCategory,
    byStatus,
    trend,
    topLocations,
  };
}
