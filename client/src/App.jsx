import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import AdminLayout from './components/layout/AdminLayout';
import DeveloperLayout from './components/layout/DeveloperLayout';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import AdminDashboard from './pages/dashboard/AdminDashboard';
import DeveloperDashboard from './pages/dashboard/DeveloperDashboard';
import Projects from './pages/projects/Projects';
import Services from './pages/services/Services';
import Monitoring from './pages/services/Monitoring';
import Deployments from './pages/deployments/Deployments';
import Incidents from './pages/incidents/Incidents';
import ActivityLogs from './pages/activity/ActivityLogs';
import AdminUsers from './pages/admin/AdminUsers';
import Settings from './pages/settings/Settings';
import { ThemeProvider } from './context/ThemeProvider';
import { useTheme } from './context/useTheme';
import { Spinner } from './components/ui';

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const { theme } = useTheme();
  if (loading) return (
    <div
      className="dx-themed min-h-screen flex items-center justify-center"
      data-theme={theme}
      style={{ background: 'var(--dx-bg)' }}
    >
      <Spinner size="lg" />
    </div>
  );
  return user ? children : <Navigate to="/login" replace />;
};

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return children;
  return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/dev/dashboard'} replace />;
};

const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return user.role === 'admin' ? children : <Navigate to="/dev/dashboard" replace />;
};

const DeveloperRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return user.role !== 'admin' ? children : <Navigate to="/admin/dashboard" replace />;
};

const RoleRedirect = ({ adminPath, devPath }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? adminPath : devPath} replace />;
};

const AppRoutes = () => (
  <Routes>
    {/* Public Auth Routes (Unchanged) */}
    <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
    <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

    {/* ADMIN PANEL – Operations Control Center */}
    <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
      <Route index element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="dashboard" element={<AdminDashboard />} />
      <Route path="users" element={<AdminUsers />} />
      <Route path="projects" element={<Projects panel="admin" />} />
      <Route path="deployments" element={<Deployments panel="admin" />} />
      <Route path="monitoring" element={<Monitoring panel="admin" />} />
      <Route path="services" element={<Services panel="admin" />} />
      <Route path="incidents" element={<Incidents panel="admin" />} />
      <Route path="activity" element={<ActivityLogs panel="admin" />} />
      <Route path="settings" element={<Settings panel="admin" />} />
    </Route>

    {/* DEVELOPER PANEL – Engineering Workspace */}
    <Route path="/dev" element={<DeveloperRoute><DeveloperLayout /></DeveloperRoute>}>
      <Route index element={<Navigate to="/dev/dashboard" replace />} />
      <Route path="dashboard" element={<DeveloperDashboard />} />
      <Route path="projects" element={<Projects panel="developer" />} />
      <Route path="deployments" element={<Deployments panel="developer" />} />
      <Route path="services" element={<Services panel="developer" />} />
      <Route path="monitoring" element={<Monitoring panel="developer" />} />
      <Route path="incidents" element={<Incidents panel="developer" />} />
      <Route path="activity" element={<ActivityLogs panel="developer" />} />
      <Route path="settings" element={<Settings panel="developer" />} />
    </Route>

    {/* Role-aware entry & legacy route redirects */}
    <Route path="/" element={<ProtectedRoute><RoleRedirect adminPath="/admin/dashboard" devPath="/dev/dashboard" /></ProtectedRoute>} />
    <Route path="/dashboard" element={<ProtectedRoute><RoleRedirect adminPath="/admin/dashboard" devPath="/dev/dashboard" /></ProtectedRoute>} />
    <Route path="/projects" element={<ProtectedRoute><RoleRedirect adminPath="/admin/projects" devPath="/dev/projects" /></ProtectedRoute>} />
    <Route path="/services" element={<ProtectedRoute><RoleRedirect adminPath="/admin/services" devPath="/dev/services" /></ProtectedRoute>} />
    <Route path="/monitoring" element={<ProtectedRoute><RoleRedirect adminPath="/admin/monitoring" devPath="/dev/monitoring" /></ProtectedRoute>} />
    <Route path="/deployments" element={<ProtectedRoute><RoleRedirect adminPath="/admin/deployments" devPath="/dev/deployments" /></ProtectedRoute>} />
    <Route path="/incidents" element={<ProtectedRoute><RoleRedirect adminPath="/admin/incidents" devPath="/dev/incidents" /></ProtectedRoute>} />
    <Route path="/activity" element={<ProtectedRoute><RoleRedirect adminPath="/admin/activity" devPath="/dev/activity" /></ProtectedRoute>} />
    <Route path="/settings" element={<ProtectedRoute><RoleRedirect adminPath="/admin/settings" devPath="/dev/settings" /></ProtectedRoute>} />
    <Route path="/users" element={<AdminRoute><Navigate to="/admin/users" replace /></AdminRoute>} />

    <Route path="*" element={<ProtectedRoute><RoleRedirect adminPath="/admin/dashboard" devPath="/dev/dashboard" /></ProtectedRoute>} />
  </Routes>
);

const AppContent = () => {
  const { theme } = useTheme();
  const dark = theme === 'dark';

  return (
    <BrowserRouter>
      <AuthProvider>
        <DataProvider>
          <MotionConfig reducedMotion="user">
          <AppRoutes />
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: dark ? '#0c1322' : '#ffffff',
                color: dark ? '#f1f6fd' : '#0f172a',
                border: `1px solid ${dark ? 'rgba(148,163,184,0.22)' : '#cbd6e6'}`,
                boxShadow: dark ? '0 16px 36px rgba(0,0,0,0.55)' : '0 12px 28px rgba(15,23,42,0.12)',
                fontSize: '14px',
                borderRadius: '12px',
              },
              success: { iconTheme: { primary: dark ? '#10b981' : '#059669', secondary: dark ? '#0c1322' : '#ffffff' } },
              error: { iconTheme: { primary: dark ? '#fb7185' : '#e11d48', secondary: dark ? '#0c1322' : '#ffffff' } },
            }}
          />
          </MotionConfig>
        </DataProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

const App = () => <ThemeProvider><AppContent /></ThemeProvider>;

export default App;
