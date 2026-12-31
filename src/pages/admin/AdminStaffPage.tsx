import { useCallback, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import { listAllComplaints } from '../../services/complaintService';
import { getFriendlyErrorMessage } from '../../services/firebase';
import { listMaintenanceStaff, toggleStaffAccountStatus } from '../../services/staffService';
import type { Complaint, UserProfile } from '../../types';

export function AdminStaffPage() {
  const [staff, setStaff] = useState<UserProfile[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [staffRows, complaintRows] = await Promise.all([
        listMaintenanceStaff(),
        listAllComplaints().catch(() => []),
      ]);
      setStaff(staffRows);
      setComplaints(complaintRows);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not load staff directory.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggle = async (member: UserProfile) => {
    const nextStatus = member.accountStatus === 'inactive' ? 'active' : 'inactive';
    setBusyUid(member.uid);
    setError('');
    try {
      await toggleStaffAccountStatus(member.uid, nextStatus);
      setStaff((prev) =>
        prev.map((s) => (s.uid === member.uid ? { ...s, accountStatus: nextStatus } : s))
      );
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not update staff account status.'));
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <DashboardLayout
      title="Staff Directory"
      breadcrumb="Admin / Maintenance Team"
      actions={
        <Link
          to="/admin/staff/add"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Add Staff Member
        </Link>
      }
    >
      <div className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading staff directory…</div>
          ) : staff.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-900">No maintenance staff provisioned yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Create technician accounts so complaints can be assigned and verified.
              </p>
              <Link
                to="/admin/staff/add"
                className="inline-flex items-center gap-2 mt-4 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                Provision First Staff Account
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Name</th>
                    <th className="py-3 px-5">Department</th>
                    <th className="py-3 px-5">Employee ID</th>
                    <th className="py-3 px-5 text-right">Active Tickets</th>
                    <th className="py-3 px-5">Account</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {staff.map((member) => {
                    const activeJobs = complaints.filter(
                      (c) => c.assignedStaffId === member.uid && c.status !== 'Resolved'
                    ).length;
                    const isInactive = member.accountStatus === 'inactive';
                    return (
                      <tr key={member.uid} className="hover:bg-slate-50">
                        <td className="py-3 px-5">
                          <p className="font-medium text-slate-900">{member.fullName}</p>
                          <p className="text-xs text-slate-500">{member.email}</p>
                        </td>
                        <td className="py-3 px-5 text-xs text-slate-700">
                          <p className="font-medium">{member.department ?? 'General Maintenance'}</p>
                          <p className="text-slate-500">{member.specialization}</p>
                        </td>
                        <td className="py-3 px-5 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {member.employeeId || member.studentId}
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums text-xs text-slate-900">
                          {activeJobs}
                        </td>
                        <td className="py-3 px-5 text-xs font-semibold whitespace-nowrap">
                          <span className={isInactive ? 'text-slate-400' : 'text-emerald-700'}>
                            {isInactive ? 'Inactive' : 'Active'}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={busyUid === member.uid}
                            onClick={() => void handleToggle(member)}
                            className="px-3 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                          >
                            {isInactive ? 'Reactivate' : 'Deactivate'}
                          </button>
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
