import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { ArrowLeft, CheckCircle2, Upload, XCircle } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { SafePhoto, StatusTimeline } from '../components/ComplaintPieces';
import { DashboardLayout } from '../components/DashboardLayout';
import {
  formatTimestamp,
  getCategoryLabel,
  getSeverityColorClasses,
  getStatusColorClasses,
  getSuggestedDepartment,
  STATUS_OPTIONS,
} from '../constants/campus';
import { useAuth } from '../context/AuthContext';
import {
  adminOverridePriority,
  adminUpdateComplaintStatus,
  assignStaffToComplaint,
  getComplaintByDocId,
  listStatusHistory,
  staffAcceptAndStartWork,
} from '../services/complaintService';
import { getFriendlyErrorMessage } from '../services/firebase';
import {
  listResolutionReportsForComplaint,
  submitResolutionReport,
  verifyResolutionReport,
} from '../services/resolutionService';
import { listMaintenanceStaff } from '../services/staffService';
import type {
  Complaint,
  ComplaintStatus,
  ResolutionReport,
  StatusHistoryEntry,
  UserProfile,
} from '../types';
import { compressImageToJpeg, formatBytes } from '../utils/imageCompressor';

export function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();

  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [reports, setReports] = useState<ResolutionReport[]>([]);
  const [staffList, setStaffList] = useState<UserProfile[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  // Admin controls
  const [selectedStaffUid, setSelectedStaffUid] = useState('');
  const [assignRemark, setAssignRemark] = useState('');
  const [adminStatus, setAdminStatus] = useState<ComplaintStatus>('Pending');
  const [adminRemark, setAdminRemark] = useState('');
  const [overrideScore, setOverrideScore] = useState(50);
  const [overrideReason, setOverrideReason] = useState('');
  const [verifyRemarks, setVerifyRemarks] = useState('');

  // Staff controls
  const [startRemark, setStartRemark] = useState('');
  const [workDescription, setWorkDescription] = useState('');
  const [completionImage, setCompletionImage] = useState('');
  const [completionMeta, setCompletionMeta] = useState('');

  const loadAll = useCallback(async () => {
    if (!id || !profile) return;
    setLoading(true);
    setError('');
    try {
      const c = await getComplaintByDocId(id);
      if (!c) {
        setComplaint(null);
        return;
      }
      setComplaint(c);
      setAdminStatus(c.status);
      setOverrideScore(c.priorityScore);
      setSelectedStaffUid(c.assignedStaffId || '');

      const [hist, reps, staff] = await Promise.all([
        listStatusHistory(c, profile).catch(() => []),
        listResolutionReportsForComplaint(c, profile).catch(() => []),
        profile.role === 'admin' ? listMaintenanceStaff().catch(() => []) : Promise.resolve([]),
      ]);
      setHistory(hist);
      setReports(reps);
      setStaffList(staff.filter((s) => s.accountStatus !== 'inactive'));
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load complaint details.'));
    } finally {
      setLoading(false);
    }
  }, [id, profile]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const backHref =
    profile?.role === 'admin'
      ? '/admin/complaints'
      : profile?.role === 'maintenance'
        ? '/maintenance/my-assignments'
        : '/student/my-complaints';

  const latestReport = reports[0] ?? null;

  const handleAssignStaff = async () => {
    if (!complaint || !profile || !selectedStaffUid) return;
    const staff = staffList.find((s) => s.uid === selectedStaffUid);
    if (!staff) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await assignStaffToComplaint({ complaint, staff, admin: profile, remark: assignRemark });
      setAssignRemark('');
      setSuccess(`Assigned to ${staff.fullName}.`);
      await loadAll();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not assign staff.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAdminStatusUpdate = async () => {
    if (!complaint || !profile) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await adminUpdateComplaintStatus({
        complaint,
        admin: profile,
        newStatus: adminStatus,
        adminRemarks: adminRemark,
      });
      setAdminRemark('');
      setSuccess(`Status updated to ${adminStatus}.`);
      await loadAll();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not update status.'));
    } finally {
      setBusy(false);
    }
  };

  const handlePriorityOverride = async () => {
    if (!complaint || !profile || overrideReason.trim().length < 5) {
      setError('Please enter a brief audit reason (at least 5 characters).');
      return;
    }
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await adminOverridePriority({
        complaint,
        admin: profile,
        newScore: overrideScore,
        reason: overrideReason,
      });
      setOverrideReason('');
      setSuccess('Priority score updated and logged in status history.');
      await loadAll();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not override priority.'));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyReport = async (decision: 'Approved' | 'Rejected') => {
    if (!complaint || !profile || !latestReport) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await verifyResolutionReport({
        complaint,
        report: latestReport,
        admin: profile,
        decision,
        remarks: verifyRemarks,
      });
      setVerifyRemarks('');
      setSuccess(
        decision === 'Approved'
          ? 'Resolution verified and complaint marked Resolved.'
          : 'Completion report returned to In Progress for rework.'
      );
      await loadAll();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Verification failed.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptWork = async () => {
    if (!complaint || !profile) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await staffAcceptAndStartWork({ complaint, staff: profile, staffRemarks: startRemark });
      setStartRemark('');
      setSuccess('Assignment accepted and marked In Progress.');
      await loadAll();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not update work status.'));
    } finally {
      setBusy(false);
    }
  };

  const handleCompletionFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageToJpeg(file);
      setCompletionImage(compressed.dataUrl);
      setCompletionMeta(`${formatBytes(compressed.sizeBytes)} · ${compressed.width}×${compressed.height}`);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not compress completion photograph.'));
    }
  };

  const handleSubmitCompletion = async () => {
    if (!complaint || !profile) return;
    if (workDescription.trim().length < 10) {
      setError('Please describe the completed work (at least 10 characters).');
      return;
    }
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await submitResolutionReport({
        complaint,
        staff: profile,
        workDescription,
        completionImageDataUrl: completionImage,
      });
      setWorkDescription('');
      setCompletionImage('');
      setCompletionMeta('');
      setSuccess('Completion report submitted for administrator verification.');
      await loadAll();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not submit completion report.'));
    } finally {
      setBusy(false);
    }
  };

  const suggestedDept = complaint ? getSuggestedDepartment(complaint.category) : null;

  return (
    <DashboardLayout
      title={complaint ? complaint.complaintId : 'Complaint Details'}
      breadcrumb={`${profile?.role ?? 'User'} / Ticket`}
      actions={
        <Link
          to={backHref}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </Link>
      }
    >
      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading complaint details…</div>
      ) : !complaint ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <h2 className="text-base font-semibold text-slate-900">Complaint not found</h2>
          <p className="text-sm text-slate-500 mt-1">
            This ticket may not exist or may belong to another user.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Primary Column */}
          <div className="lg:col-span-8 space-y-6">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}
            {success && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
                {success}
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-mono text-slate-500">
                    {complaint.complaintId}
                    {complaint.isDemo ? ' · Sample Record' : ''}
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 mt-1">{complaint.title}</h2>
                  <p className="text-xs text-slate-500 mt-1.5">
                    {complaint.location}
                    <span aria-hidden="true" className="mx-2">·</span>
                    {getCategoryLabel(complaint.category)}
                    <span aria-hidden="true" className="mx-2">·</span>
                    <span className="tabular-nums">{formatTimestamp(complaint.createdAt)}</span>
                  </p>
                </div>

                <div className="text-right">
                  <p className={`text-sm font-semibold ${getStatusColorClasses(complaint.status)}`}>
                    {complaint.status}
                  </p>
                  <p className={`text-xs font-medium mt-0.5 tabular-nums ${getSeverityColorClasses(complaint.priorityLabel)}`}>
                    {complaint.priorityLabel} · {complaint.priorityScore}/100
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Description</h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {complaint.description}
                </p>
              </div>

              {/* Before / After Photo Comparison */}
              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-2">Reported photo (Before)</p>
                  <SafePhoto src={complaint.imageDataUrl} alt="Reported campus issue" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-2">
                    Completion proof (After)
                  </p>
                  <SafePhoto
                    src={latestReport?.completionImageDataUrl}
                    alt="Maintenance completion proof"
                  />
                </div>
              </div>

              {complaint.aiSuggestion && (
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <p className="font-semibold text-slate-900">
                    AI image suggestion: {getCategoryLabel(complaint.aiSuggestion.predictedCategory)}
                    {typeof complaint.aiSuggestion.confidence === 'number' && (
                      <span className="font-mono text-slate-500 ml-2">
                        {Math.round(complaint.aiSuggestion.confidence * 100)}%
                      </span>
                    )}
                  </p>
                  <p className="text-slate-600">{complaint.aiSuggestion.visualDescription}</p>
                  <p className="text-slate-500">{complaint.aiSuggestion.reasoning}</p>
                </div>
              )}
            </div>

            {/* Latest Resolution Report */}
            {latestReport && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Latest completion report</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {latestReport.staffName} · {latestReport.staffDepartment} ·{' '}
                      <span className="tabular-nums">{formatTimestamp(latestReport.submittedAt)}</span>
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-800">
                    {latestReport.verificationStatus}
                  </span>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">{latestReport.workDescription}</p>

                {latestReport.verificationRemarks && (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    <strong>Admin remarks ({latestReport.verifiedByName}):</strong>{' '}
                    {latestReport.verificationRemarks}
                  </div>
                )}

                {profile?.role === 'admin' && latestReport.verificationStatus === 'Pending Verification' && (
                  <div className="pt-3 border-t border-slate-200 space-y-3">
                    <textarea
                      rows={2}
                      value={verifyRemarks}
                      onChange={(e) => setVerifyRemarks(e.target.value)}
                      placeholder="Add verification remarks (required when requesting rework)…"
                      className="w-full p-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleVerifyReport('Approved')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve &amp; Mark Resolved
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleVerifyReport('Rejected')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject &amp; Request Rework
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Status Timeline */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Audit &amp; status timeline</h3>
              <StatusTimeline entries={history} />
            </div>
          </div>

          {/* Right Column: Metadata & Role Actions */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
              <h3 className="text-sm font-semibold text-slate-900">Ticket summary</h3>
              <dl className="divide-y divide-slate-100">
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-500">Reporter</dt>
                  <dd className="text-slate-900 font-medium text-right">
                    {complaint.studentName} ({complaint.studentId})
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-500">Severity</dt>
                  <dd className="text-slate-900 font-medium">{complaint.severity}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-500">Suggested Dept</dt>
                  <dd className="text-slate-900 font-medium">{suggestedDept}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-500">Assigned Staff</dt>
                  <dd className="text-slate-900 font-medium text-right">
                    {complaint.assignedStaffName || 'Unassigned'}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-500">Updated</dt>
                  <dd className="text-slate-900 tabular-nums text-right">
                    {formatTimestamp(complaint.updatedAt)}
                  </dd>
                </div>
              </dl>
              {complaint.adminRemarks && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-slate-500 mb-1">Latest admin remark</p>
                  <p className="text-slate-800">{complaint.adminRemarks}</p>
                </div>
              )}
              {complaint.staffRemarks && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-slate-500 mb-1">Latest staff remark</p>
                  <p className="text-slate-800">{complaint.staffRemarks}</p>
                </div>
              )}
            </div>

            {/* Maintenance Staff Actions */}
            {profile?.role === 'maintenance' && complaint.status !== 'Resolved' && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">Technician actions</h3>

                {complaint.status === 'Pending' && (
                  <div className="space-y-2.5 pb-4 border-b border-slate-200">
                    <textarea
                      rows={2}
                      value={startRemark}
                      onChange={(e) => setStartRemark(e.target.value)}
                      placeholder="Optional note before starting work…"
                      className="w-full p-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAcceptWork()}
                      className="w-full py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                    >
                      Accept &amp; Mark In Progress
                    </button>
                  </div>
                )}

                <div className="space-y-3">
                  <p className="text-xs font-medium text-slate-700">
                    Submit completion report for admin verification
                  </p>
                  <textarea
                    rows={3}
                    value={workDescription}
                    onChange={(e) => setWorkDescription(e.target.value)}
                    placeholder="Summarize the repair completed and materials replaced…"
                    className="w-full p-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                  <label className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {completionImage ? 'Replace Completion Photo' : 'Upload Completion Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleCompletionFile(e)}
                      className="sr-only"
                    />
                  </label>
                  {completionImage && (
                    <div className="space-y-1">
                      <img
                        src={completionImage}
                        alt="Completion proof preview"
                        className="w-full h-32 object-cover rounded-lg border border-slate-200"
                      />
                      <p className="text-[11px] font-mono text-slate-500">{completionMeta}</p>
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSubmitCompletion()}
                    className="w-full py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                  >
                    Submit Report for Verification
                  </button>
                </div>
              </div>
            )}

            {/* Admin Actions */}
            {profile?.role === 'admin' && (
              <>
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">Assign maintenance staff</h3>
                  <select
                    value={selectedStaffUid}
                    onChange={(e) => setSelectedStaffUid(e.target.value)}
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  >
                    <option value="">Select active staff member…</option>
                    {staffList.map((s) => (
                      <option key={s.uid} value={s.uid}>
                        {s.fullName} — {s.department}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={assignRemark}
                    onChange={(e) => setAssignRemark(e.target.value)}
                    placeholder="Assignment note (optional)"
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="button"
                    disabled={busy || !selectedStaffUid}
                    onClick={() => void handleAssignStaff()}
                    className="w-full py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    {complaint.assignedStaffId ? 'Update Assignment' : 'Assign Staff'}
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">Update status</h3>
                  <select
                    value={adminStatus}
                    onChange={(e) => setAdminStatus(e.target.value as ComplaintStatus)}
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    value={adminRemark}
                    onChange={(e) => setAdminRemark(e.target.value)}
                    placeholder="Remarks visible to student & staff…"
                    className="w-full p-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAdminStatusUpdate()}
                    className="w-full py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    Save Status Update
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">Override priority score</h3>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={overrideScore}
                      onChange={(e) => setOverrideScore(Number(e.target.value))}
                      className="flex-1"
                    />
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 w-8 text-right">
                      {overrideScore}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Audit reason for override"
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePriorityOverride()}
                    className="w-full py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    Log Priority Override
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </DashboardLayout>
  );
}
