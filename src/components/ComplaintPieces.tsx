import { Image as ImageIcon } from 'lucide-react';
import { formatTimestamp, getStatusColorClasses } from '../constants/campus';
import type { StatusHistoryEntry } from '../types';

export function SafePhoto({
  src,
  alt,
  className = 'w-full h-56 object-cover',
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  if (!src) {
    return (
      <div className={`${className} bg-slate-100 border border-slate-200 rounded-lg flex flex-col items-center justify-center text-slate-400 gap-2`}>
        <ImageIcon className="w-6 h-6" />
        <span className="text-xs">No photograph attached</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={`${className} rounded-lg border border-slate-200 bg-slate-100`}
    />
  );
}

export function StatusTimeline({ entries }: { entries: StatusHistoryEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        No status updates recorded yet. Updates appear here as administrators and maintenance staff progress this ticket.
      </p>
    );
  }

  return (
    <ol className="divide-y divide-slate-200">
      {entries.map((entry) => (
        <li key={entry.id} className="py-3.5 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className={`font-semibold ${getStatusColorClasses(entry.newStatus)}`}>
                {entry.newStatus}
              </span>
              {entry.previousStatus !== entry.newStatus && (
                <>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-slate-500">from {entry.previousStatus}</span>
                </>
              )}
            </div>
            <span className="text-slate-400 tabular-nums">{formatTimestamp(entry.createdAt)}</span>
          </div>
          <p className="text-sm text-slate-700 mt-1">{entry.remark}</p>
          <p className="text-xs text-slate-500 mt-1">
            {entry.updatedByName}
            {entry.updatedByRole ? ` · ${entry.updatedByRole}` : ''}
          </p>
        </li>
      ))}
    </ol>
  );
}
