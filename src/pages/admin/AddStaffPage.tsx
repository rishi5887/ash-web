import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import { DEPARTMENTS } from '../../constants/campus';
import { provisionStaffAccount } from '../../services/authService';
import { getFriendlyErrorMessage } from '../../services/firebase';
import type { Department } from '../../types';

export function AddStaffPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState<Department>('Plumbing');
  const [specialization, setSpecialization] = useState('');
  const [role, setRole] = useState<'maintenance' | 'admin'>('maintenance');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Temporary password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await provisionStaffAccount({
        fullName,
        email,
        password,
        employeeId,
        phone,
        department,
        specialization: specialization.trim() || `${department} Technician`,
        role,
      });
      navigate('/admin/staff', { replace: true });
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not provision account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Provision Staff Account" breadcrumb="Admin / Staff / Add">
      <div className="max-w-xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <p className="text-sm text-slate-600 mb-6">
          Creates a new Firebase Authentication account via an isolated secondary session so you remain signed in as administrator.
        </p>

        {error && (
          <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="role" className="block text-xs font-medium text-slate-700 mb-1.5">
                Account role
              </label>
              <select
                id="role"
                value={role}
                onChange={(e) => setRole(e.target.value as 'maintenance' | 'admin')}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg"
              >
                <option value="maintenance">Maintenance Staff</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div>
              <label htmlFor="employeeId" className="block text-xs font-medium text-slate-700 mb-1.5">
                Employee ID
              </label>
              <input
                id="employeeId"
                type="text"
                required
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
                placeholder="VTU-MNT-01"
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="fullName" className="block text-xs font-medium text-slate-700 mb-1.5">
              Full name
            </label>
            <input
              id="fullName"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Mahesh Patil"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-slate-700 mb-1.5">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@vtu.ac.in"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                Phone (optional)
              </label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {role === 'maintenance' && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="department" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Department
                </label>
                <select
                  id="department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value as Department)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="specialization" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Specialization
                </label>
                <input
                  id="specialization"
                  type="text"
                  required
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="e.g. Pipeline & Pump Repair"
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="password" className="block text-xs font-medium text-slate-700 mb-1.5">
              Temporary password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/admin/staff')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Provisioning…' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
