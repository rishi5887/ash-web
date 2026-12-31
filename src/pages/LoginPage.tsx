import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PublicHeader } from '../components/PublicHeader';
import { useAuth } from '../context/AuthContext';
import { loginWithEmail } from '../services/authService';
import { getFriendlyErrorMessage } from '../services/firebase';

export function LoginPage({ adminOnly = false }: { adminOnly?: boolean }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshProfile } = useAuth();

  const from = (location.state as { from?: string } | null)?.from;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const profile = await loginWithEmail(email, password);
      await refreshProfile();

      if (!profile) {
        setError('Account profile was not found. Please contact the campus administrator.');
        return;
      }

      if (adminOnly && profile.role !== 'admin') {
        setError('This sign-in page is reserved for administrators. Use the standard sign-in page instead.');
        return;
      }

      if (from && !from.startsWith('/login') && !from.startsWith('/admin/login')) {
        navigate(from, { replace: true });
        return;
      }

      if (profile.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (profile.role === 'maintenance') {
        navigate('/maintenance/dashboard', { replace: true });
      } else {
        navigate('/student/dashboard', { replace: true });
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to sign in. Please check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
          <div className="mb-6">
            <p className="text-xs font-medium text-slate-500">
              {adminOnly ? 'Administrator Access' : 'Student & Maintenance Portal'}
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">
              {adminOnly ? 'Admin Sign In' : 'Sign in to CampusEye'}
            </h1>
            <p className="text-sm text-slate-600 mt-1.5">
              {adminOnly
                ? 'Manage complaints, assign maintenance teams, and verify completed repairs.'
                : 'Report campus issues, track tickets, or manage assigned field repairs.'}
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-slate-700 mb-1.5">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@campus.edu"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            {adminOnly ? (
              <Link to="/login" className="hover:text-slate-900 underline underline-offset-4">
                Student &amp; Staff Login
              </Link>
            ) : (
              <Link to="/register" className="hover:text-slate-900 underline underline-offset-4">
                Create student account
              </Link>
            )}
            <Link to={adminOnly ? '/track' : '/admin/login'} className="hover:text-slate-900 underline underline-offset-4">
              {adminOnly ? 'Track issue' : 'Admin sign in'}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
