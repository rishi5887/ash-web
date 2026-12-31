import { Printer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { PublicHeader } from '../components/PublicHeader';
import { QrCodeImage } from '../components/QrCodeImage';
import { CAMPUS_LOCATIONS } from '../constants/campus';
import { useAuth } from '../context/AuthContext';

export function QrCodesPage() {
  const { profile } = useAuth();
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';

  const content = (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <p className="text-sm text-slate-600 max-w-2xl">
          Print and post these stickers at campus entrances, hostels, labs, and corridors. Scanning a sticker opens the report form with that exact building and map pin pre-selected.
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Printer className="w-4 h-4" />
          Print Sticker Sheet
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 print-grid">
        {CAMPUS_LOCATIONS.map((loc) => {
          const targetPath = `/student/report?location=${encodeURIComponent(loc.name)}`;
          const fullUrl = `${baseUrl}#${targetPath}`;
          return (
            <div
              key={loc.id}
              className="print-card bg-white border border-slate-200 rounded-xl p-5 flex flex-col items-center text-center"
            >
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                VTU Kalaburagi · {loc.shortCode}
              </p>
              <h2 className="text-base font-bold text-slate-900 mt-1">{loc.name}</h2>
              <p className="text-xs text-slate-500 mb-4">{loc.zone}</p>

              <QrCodeImage value={fullUrl} label={loc.name} />

              <p className="text-xs text-slate-600 mt-4">
                Scan to report a maintenance issue at this location.
              </p>
              <Link
                to={targetPath}
                className="no-print mt-3 text-xs font-semibold text-slate-900 underline underline-offset-4 hover:text-slate-600"
              >
                Open pre-filled report form
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (profile) {
    return (
      <DashboardLayout title="QR Location Directory" breadcrumb="CampusEye / Stickers">
        {content}
      </DashboardLayout>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="max-w-[1200px] w-full mx-auto px-6 py-10">
        <div className="mb-6 no-print">
          <p className="text-xs font-medium text-slate-500">Printable Stickers</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-1">
            CampusEye QR Directory
          </h1>
        </div>
        {content}
      </main>
    </div>
  );
}
