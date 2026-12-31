import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { AddStaffPage } from './pages/admin/AddStaffPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminComplaintsPage } from './pages/admin/AdminComplaintsPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminStaffPage } from './pages/admin/AdminStaffPage';
import { CampusMapPage } from './pages/CampusMapPage';
import { ComplaintDetailPage } from './pages/ComplaintDetailPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MaintenanceDashboard } from './pages/maintenance/MaintenanceDashboard';
import { MyAssignmentsPage } from './pages/maintenance/MyAssignmentsPage';
import { QrCodesPage } from './pages/QrCodesPage';
import { RegisterPage } from './pages/RegisterPage';
import { MyComplaintsPage } from './pages/student/MyComplaintsPage';
import { ReportComplaintPage } from './pages/student/ReportComplaintPage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { TrackComplaintPage } from './pages/TrackComplaintPage';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<LoginPage adminOnly />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/track" element={<TrackComplaintPage />} />
            <Route path="/campus-map" element={<CampusMapPage />} />
            <Route path="/qr-codes" element={<QrCodesPage />} />

            {/* Student routes */}
            <Route
              path="/student/dashboard"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/report"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <ReportComplaintPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/my-complaints"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <MyComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/complaint/:id"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <ComplaintDetailPage />
                </ProtectedRoute>
              }
            />

            {/* Admin routes */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/complaints"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminComplaintsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/complaint/:id"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ComplaintDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/staff"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminStaffPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/staff/add"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AddStaffPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminAnalyticsPage />
                </ProtectedRoute>
              }
            />

            {/* Maintenance staff routes */}
            <Route
              path="/maintenance/dashboard"
              element={
                <ProtectedRoute allowedRoles={['maintenance']}>
                  <MaintenanceDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/maintenance/my-assignments"
              element={
                <ProtectedRoute allowedRoles={['maintenance']}>
                  <MyAssignmentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/maintenance/complaint/:id"
              element={
                <ProtectedRoute allowedRoles={['maintenance']}>
                  <ComplaintDetailPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
