import { ArrowRight, CheckCircle2, MapPin, QrCode, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicHeader } from '../components/PublicHeader';
import heroImg from '../assets/images/hero_vtu_campus_1798685176885.jpg';
import walkwayImg from '../assets/images/campus_walkway_clean_1798685177708.jpg';
import workshopImg from '../assets/images/campus_facilities_team_1798685176902.jpg';

const HERO_IMG = heroImg;
const WALKWAY_IMG = walkwayImg;
const WORKSHOP_IMG = workshopImg;

export function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicHeader />

      {/* Hero Section */}
      <section className="max-w-[1200px] mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs font-semibold text-slate-500 mb-3">
              VTU Regional Campus Kalaburagi
            </p>
            <h1
              className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.08]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Campus maintenance tracked from report to verified repair.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed mt-5 max-w-md">
              Scan a building QR code, attach a compressed photo, and confirm existing issues before work crews are dispatched. Every resolution requires photo proof and administrator sign-off.
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-8">
              <Link
                to="/student/report"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Report an Issue
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/track"
                className="inline-flex items-center px-5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                Track by Ticket ID
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
              <img
                src={HERO_IMG}
                alt="VTU Regional Campus Kalaburagi academic buildings and walkways"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Quantitative Summary Strip */}
        <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">10</p>
            <p className="text-xs text-slate-600 mt-1">Mapped campus zones with printable QR stickers</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">&le; 300 KB</p>
            <p className="text-xs text-slate-600 mt-1">Browser-compressed JPEG evidence per ticket</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">4 Stages</p>
            <p className="text-xs text-slate-600 mt-1">Pending, In Progress, Verification, Resolved</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">48 hrs</p>
            <p className="text-xs text-slate-600 mt-1">Automatic overdue flagging on pending tickets</p>
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section className="bg-white border-y border-slate-200 py-16 lg:py-20">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="max-w-xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              How CampusEye routes every maintenance request
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
              Structured workflows keep students, facility administrators, and field technicians working from one auditable timeline.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="pt-5 border-t border-slate-200">
              <QrCode className="w-5 h-5 text-slate-900 mb-4" />
              <h3 className="text-base font-semibold text-slate-900">01. Capture with location &amp; AI assist</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Students scan building QR stickers or pin exact spots on the Leaflet campus map. Uploaded photos are compressed in the browser and checked for suggested categories.
              </p>
            </div>

            <div className="pt-5 border-t border-slate-200">
              <MapPin className="w-5 h-5 text-slate-900 mb-4" />
              <h3 className="text-base font-semibold text-slate-900">02. Deduplicate and prioritize</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Before submission, TF-IDF similarity compares against open campus summaries. Students can upvote existing reports to raise priority instead of filing duplicates.
              </p>
            </div>

            <div className="pt-5 border-t border-slate-200">
              <CheckCircle2 className="w-5 h-5 text-slate-900 mb-4" />
              <h3 className="text-base font-semibold text-slate-900">03. Repair with verified proof</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Assigned technicians upload completion photographs and work notes. Complaints remain Awaiting Verification until an administrator approves the repair.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Feature Pair */}
      <section className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20 space-y-16">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
              <img
                src={WALKWAY_IMG}
                alt="Maintained university walkway lined with trees and seating"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-6 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Live campus map without exposing student details
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Every complaint automatically syncs a sanitized summary containing only the issue type, block location, status, and map coordinates. Students can review campus-wide hotspots and upvote open issues with full privacy isolation.
            </p>
            <div className="pt-2 flex flex-wrap gap-4 text-sm font-semibold">
              <Link to="/campus-map" className="text-slate-900 underline underline-offset-4 hover:text-slate-600">
                Explore Campus Map
              </Link>
              <Link to="/qr-codes" className="text-slate-900 underline underline-offset-4 hover:text-slate-600">
                View Printable QR Stickers
              </Link>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <ShieldCheck className="w-4 h-4 text-slate-700" />
              Role-scoped access control
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Dedicated portals for students, staff, and administrators
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Public sign-up strictly provisions student accounts. Maintenance staff accounts are issued and managed exclusively by administrators, ensuring every assignment, remark, and verification decision is accurately attributed.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/register"
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
              >
                Create Student Account
              </Link>
              <Link
                to="/admin/login"
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
              >
                Administrator Sign In
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6 order-1 lg:order-2">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
              <img
                src={WORKSHOP_IMG}
                alt="Organized campus facilities workshop desk with inspection tools"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 no-print">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>CampusEye · VTU Regional Campus Kalaburagi</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/track" className="hover:text-slate-900">Track Issue</Link>
            <Link to="/campus-map" className="hover:text-slate-900">Campus Map</Link>
            <Link to="/qr-codes" className="hover:text-slate-900">QR Stickers</Link>
            <Link to="/login" className="hover:text-slate-900">Student &amp; Staff Login</Link>
            <Link to="/admin/login" className="hover:text-slate-900">Admin Portal</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
