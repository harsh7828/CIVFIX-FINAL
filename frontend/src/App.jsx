import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from './store/authStore';

import Navbar from './components/layout/Navbar';
import Sidebar from './components/layout/Sidebar';
import Footer from './components/layout/Footer';
import ErrorBoundary from './components/common/ErrorBoundary';

import Home from './pages/citizen/Home';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ReportIssue from './pages/citizen/ReportIssue';
import MyComplaints from './pages/citizen/MyComplaints';
import NearbyIssues from './pages/citizen/NearbyIssues';
import ComplaintDetail from './pages/citizen/ComplaintDetail';
import Leaderboard from './pages/citizen/Leaderboard';

import AdminDashboard from './pages/admin/Dashboard';
import AllComplaints from './pages/admin/AllComplaints';
import IssueMap from './pages/admin/IssueMap';
import Analytics from './pages/admin/Analytics';
import Departments from './pages/admin/Departments';
import CityHealthScore from './pages/admin/CityHealthScore';

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function AdminRoute({ children }) {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role !== 'admin' && user?.role !== 'department_officer')
    return <Navigate to="/" replace />;
  return children;
}

function AdminLayout({ children }) {
  return (
    <div className="flex min-h-screen bg-surface-page dark:bg-gray-950">
      <Sidebar />
      <div className="flex-1 ml-16 lg:ml-60">
        <div className="p-4 lg:p-8">{children}</div>
      </div>
    </div>
  );
}

function CitizenLayout({ children }) {
  return (
    <div className="min-h-screen bg-surface-page dark:bg-gray-950 flex flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#fff',
            color: '#1E2530',
            border: '1px solid #E2E8F0',
            borderRadius: '12px',
            fontSize: '14px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
          },
          success: { iconTheme: { primary: '#27A85E', secondary: '#fff' } },
          error: { iconTheme: { primary: '#D12B2B', secondary: '#fff' } },
        }}
      />

      <Routes>
        {/* Public */}
        <Route path="/" element={<CitizenLayout><Home /></CitizenLayout>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/health-score" element={<CitizenLayout><CityHealthScore /></CitizenLayout>} />

        {/* Citizen (protected) */}
        <Route path="/report" element={<ProtectedRoute><CitizenLayout><ReportIssue /></CitizenLayout></ProtectedRoute>} />
        <Route path="/my-complaints" element={<ProtectedRoute><CitizenLayout><MyComplaints /></CitizenLayout></ProtectedRoute>} />
        <Route path="/nearby" element={<ProtectedRoute><CitizenLayout><NearbyIssues /></CitizenLayout></ProtectedRoute>} />
        <Route path="/complaint/:id" element={<CitizenLayout><ComplaintDetail /></CitizenLayout>} />
        <Route path="/leaderboard" element={<CitizenLayout><Leaderboard /></CitizenLayout>} />

        {/* Admin */}
        <Route path="/admin" element={<AdminRoute><AdminLayout><AdminDashboard /></AdminLayout></AdminRoute>} />
        <Route path="/admin/complaints" element={<AdminRoute><AdminLayout><AllComplaints /></AdminLayout></AdminRoute>} />
        <Route path="/admin/map" element={<AdminRoute><AdminLayout><IssueMap /></AdminLayout></AdminRoute>} />
        <Route path="/admin/analytics" element={<AdminRoute><AdminLayout><Analytics /></AdminLayout></AdminRoute>} />
        <Route path="/admin/departments" element={<AdminRoute><AdminLayout><Departments /></AdminLayout></AdminRoute>} />
        <Route path="/admin/health-score" element={<AdminRoute><AdminLayout><CityHealthScore /></AdminLayout></AdminRoute>} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}
